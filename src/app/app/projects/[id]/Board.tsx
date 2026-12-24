"use client";
import Link from "next/link";
import { useState, useRef, useLayoutEffect, type PointerEvent } from "react";
import { Shell, post, useCreationAttempts } from "@/app/Workspace";
import {
  advance,
  difference,
  finish,
  formatDate,
  validDates,
  type Draft,
  type Task,
  type Member,
  type Project,
} from "@/lib/calendar";

type Edit = Draft & { id?: string; version?: number };
type Step = { delta: number; resize: boolean };
function rebase(base: Draft, edit: Edit, latest: Task): Task {
  return {
    ...latest,
    title: edit.title === base.title ? latest.title : edit.title,
    start: edit.start === base.start ? latest.start : edit.start,
    duration: edit.duration === base.duration ? latest.duration : edit.duration,
    dependsOn:
      edit.dependsOn === base.dependsOn ? latest.dependsOn : edit.dependsOn,
  };
}
const days = (n: number) => n + (n === 1 ? " day" : " days");
type Drag = {
  id: string;
  x: number;
  unit: number;
  resize: boolean;
  delta: number;
};
const empty: Edit = { title: "", start: "", duration: 1, dependsOn: null };
const sortTasks = (a: Task, b: Task) =>
  a.start.localeCompare(b.start) || a.id.localeCompare(b.id);
function adjust(task: Task, delta: number, resize: boolean) {
  const start = resize ? task.start : advance(task.start, delta);
  const duration = resize ? Math.max(1, task.duration + delta) : task.duration;
  return { ...task, start, duration };
}

export function Board({
  project,
  member,
  tasks: initial,
}: {
  project: Project;
  member: Member;
  tasks: Task[];
}) {
  const [tasks, setTasks] = useState(initial);
  const attempts = useCreationAttempts();
  const sentDrafts = useRef(new Map<number, Draft>());
  const [edit, setEdit] = useState<Edit | null>(null);
  const [latest, setLatest] = useState<Task | null>(null);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const baseline = useRef<Draft>(empty);
  const queue = useRef<{ id: string; steps: Step[] } | null>(null);
  const loadButton = useRef<HTMLButtonElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const bars = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (busy || !focusAfter.current) return;
    focusAfter.current();
    focusAfter.current = null;
  });
  const name = useRef<HTMLInputElement>(null);
  const viewer = member.role === "viewer";
  const url = "/api/projects/" + project.id + "/tasks";
  // Keep a single task visibly moving across its row during keyboard edits.
  const [origin, setOrigin] = useState<string | undefined>(initial[0]?.start);
  const first = tasks[0]?.start;
  const axis =
    first && origin && origin < first && difference(origin, first) < 14
      ? origin
      : first;
  const last = tasks.map(finish).sort().at(-1);
  const span =
    axis && last
      ? Math.max(21, Math.ceil((difference(axis, last) + 3) / 7) * 7)
      : 21;
  const calendar = Array.from({ length: 7 }, (_, i) =>
    Math.floor((i * span) / 7),
  ).filter((day) => !axis || day <= difference(axis, "9999-12-31"));
  const locked = busy || !!edit;

  function open(task: Edit | null) {
    sentDrafts.current.clear();
    setProblem("");
    setLatest(null);
    setConfirm(false);
    setDeleted(false);
    setEdit(task);
    if (task) focusAfter.current = () => name.current?.focus();
  }
  function replace(task: Task) {
    if (!tasks.length || !origin || task.start < origin) setOrigin(task.start);
    setTasks((old) =>
      [...old.filter((t) => t.id !== task.id), task].sort(sortTasks),
    );
  }

  function returnToBar(id?: string) {
    focusAfter.current = () =>
      ((id && bars.current.get(id)) || add.current)?.focus();
  }

  async function save(
    draft: Edit,
    remove = false,
    original?: Task,
  ): Promise<Task | undefined> {
    if (busy || viewer) return;
    setBusy(true);
    setProblem("");
    setMessage("");
    const submission = draft.id ? null : attempts.next();
    if (submission) sentDrafts.current.set(submission.attempt, draft);
    const res = await post(
      url + (draft.id ? "/" + draft.id : ""),
      submission ? { ...draft, ...submission } : draft,
      remove ? "DELETE" : draft.id ? "PATCH" : "POST",
    );
    const result = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok || !result) {
      if (result?.tasks) setTasks(result.tasks);
      if (res.status === 409 && result?.latest) {
        // Only the server knows which submission committed before a lost reply.
        const base = draft.id
          ? original ?? tasks.find((t) => t.id === draft.id)
          : sentDrafts.current.get(result.highestAttempt);
        baseline.current = base ?? result.latest;
        setEdit(draft);
        setLatest(result.latest);
        setConfirm(false);
        focusAfter.current = () => loadButton.current?.focus();
      } else {
        if (res.status === 404 && result?.tasks) {
          setDeleted(true);
          setConfirm(false);
        }
        focusAfter.current = () => error.current?.focus();
      }
      setProblem(result?.error || "Save failed. Please try again.");
      return;
    }
    if (remove) {
      setTasks((old) => old.filter((t) => t.id !== draft.id));
      setMessage(draft.title + " deleted.");
    } else {
      replace(result);
      setMessage(
        result.title +
          " saved. Starts " +
          result.start +
          ", " +
          days(result.duration) +
          ".",
      );
    }
    open(null);
    if (edit) returnToBar(remove ? undefined : result.id);
    if (!remove) return result;
  }

  // Serialize distinct key presses against the version acknowledged by each save.
  async function nudge(task: Task, delta: number, resize: boolean) {
    if (viewer || edit) return;
    if (queue.current) {
      if (queue.current.id === task.id)
        queue.current.steps.push({ delta, resize });
      return;
    }
    if (busy) return;
    const steps = [{ delta, resize }];
    queue.current = { id: task.id, steps };
    let current = task;
    try {
      while (steps.length) {
        const step = steps.shift()!;
        const next = adjust(current, step.delta, step.resize);
        if (!validDates(next.start, next.duration))
          return setProblem("That change is outside the supported dates.");
        if (
          next.duration === current.duration &&
          next.start === current.start
        ) {
          setMessage("Minimum duration is one day.");
          continue;
        }
        const saved = await save(next, false, current);
        if (!saved) return;
        current = saved;
      }
    } finally {
      queue.current = null;
    }
  }

  function begin(e: PointerEvent<HTMLButtonElement>, task: Task) {
    if (viewer || locked || e.button !== 0 || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const unit =
      e.currentTarget.parentElement!.getBoundingClientRect().width / span;
    setDrag({
      id: task.id,
      x: e.clientX,
      unit,
      resize: (e.target as HTMLElement).hasAttribute("data-resize"),
      delta: 0,
    });
  }

  return (
    <Shell member={member}>
      <Link className="entryLink" href="/app">
        ← All projects
      </Link>
      <div className="line titleRow">
        <h1>{project.name}</h1>
        {!viewer && (
          <button
            className="action"
            disabled={locked}
            ref={add}
            onClick={() => {
              attempts.reset();
              open(empty);
            }}
          >
            Add task
          </button>
        )}
      </div>
      <p id="help" className="muted">
        {viewer
          ? "View only. Ask an editor or owner to update the schedule."
          : "Drag a bar to move it or pull its right edge to resize. On a focused bar, use ← and → to move one day or Shift + ← and → to resize."}
      </p>
      {edit && (
        <form
          className="editor sheet"
          onSubmit={(e) => {
            e.preventDefault();
            void save(edit);
          }}
        >
          <h2>{edit.id ? "Edit task" : "New task"}</h2>
          <fieldset disabled={busy}>
            <label>
              Task title
              <input
                required
                ref={name}
                maxLength={100}
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              Start date
              <input
                required
                type="date"
                min="1900-01-01"
                max="9999-12-31"
                value={edit.start}
                onChange={(e) => setEdit({ ...edit, start: e.target.value })}
              />
            </label>
            <label>
              Duration (days)
              <input
                required
                type="number"
                min={1}
                max={3650}
                value={edit.duration || ""}
                onChange={(e) =>
                  setEdit({ ...edit, duration: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Starts after
              <select
                value={edit.dependsOn || ""}
                onChange={(e) =>
                  setEdit({ ...edit, dependsOn: e.target.value || null })
                }
              >
                <option value="">No predecessor</option>
                {tasks
                  .filter((t) => t.id !== edit.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </label>
          </fieldset>
          {latest && (
            <div className="conflict">
              <h3>Latest saved version</h3>
              <p>
                {latest.title} · {latest.start} · {days(latest.duration)} ·{" "}
                {latest.dependsOn
                  ? "Starts after " +
                    (tasks.find((t) => t.id === latest.dependsOn)?.title ??
                      "an unavailable task")
                  : "No predecessor"}
              </p>
              <button
                type="button"
                className="flat"
                ref={loadButton}
                onClick={() => open(latest)}
              >
                Load latest
              </button>
              <button
                type="button"
                className="flat"
                onClick={() => open(rebase(baseline.current, edit, latest))}
              >
                Keep my draft for review
              </button>
            </div>
          )}
          <div className="line">
            <button className="action" disabled={busy || !!latest || deleted}>
              Save task
            </button>
            <button
              type="button"
              disabled={busy}
              className="flat"
              onClick={() => {
                returnToBar(edit.id);
                open(null);
              }}
            >
              Cancel
            </button>
            {edit.id && !latest && !deleted && (
              <button
                type="button"
                disabled={busy}
                className="flat danger"
                onClick={() =>
                  confirm ? void save(edit, true) : setConfirm(true)
                }
              >
                {confirm ? "Confirm deletion" : "Delete task"}
              </button>
            )}
          </div>
        </form>
      )}
      <div role="status" className="feedback">
        {busy ? "Saving…" : problem ? "" : message}
      </div>
      {problem && (
        <p role="alert" ref={error} tabIndex={-1}>
          {problem}
        </p>
      )}
      {!tasks.length ? (
        <p className="sheet">
          No tasks yet.{" "}
          {viewer
            ? "New tasks will appear here."
            : "Add a task to set the first date on this timeline."}
        </p>
      ) : (
        <section className="schedule" aria-label="Project timeline">
          <div className="line range">
            <h2>Timeline</h2>
            <span>
              {first} — {last}
            </span>
          </div>
          <div className="trackRow ruler" aria-hidden>
            <strong>
              {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
            </strong>
            <div className="track">
              {calendar.map((day) => (
                <span key={day} style={{ left: (day / span) * 100 + "%" }}>
                  {formatDate(advance(axis, day))}
                </span>
              ))}
            </div>
          </div>
          {tasks.map((task, index) => {
            const moving = drag?.id === task.id ? drag : null;
            const preview = moving
              ? adjust(task, moving.delta, moving.resize)
              : task;
            const label =
              task.title + ", " + preview.start + ", " + days(preview.duration);
            const dependency = tasks.find((t) => t.id === task.dependsOn);
            return (
              <div className="trackRow" key={task.id}>
                <div className="taskName">
                  {viewer ? (
                    <strong>{task.title}</strong>
                  ) : (
                    <button
                      disabled={locked}
                      aria-label={"Edit " + task.title}
                      onClick={() => open(task)}
                    >
                      {task.title}
                    </button>
                  )}
                  <span>
                    {preview.start} · {preview.duration}d
                  </span>
                  {dependency && <small>After {dependency.title}</small>}
                </div>
                <div className="track">
                  <button
                    className="bar"
                    ref={(el) => {
                      if (el) bars.current.set(task.id, el);
                      else bars.current.delete(task.id);
                    }}
                    data-tone={index % 3}
                    aria-label={label}
                    aria-describedby="help"
                    disabled={viewer}
                    aria-disabled={locked || viewer}
                    title={label}
                    style={{
                      left:
                        "min(" +
                        (difference(axis, preview.start) / span) * 100 +
                        "%, 100% - var(--bar-min))",
                      width: (preview.duration / span) * 100 + "%",
                    }}
                    onPointerDown={(e) => begin(e, task)}
                    onPointerMove={(e) => {
                      if (
                        !moving ||
                        !e.currentTarget.hasPointerCapture(e.pointerId)
                      )
                        return;
                      const delta = Math.round(
                        (e.clientX - moving.x) / moving.unit,
                      );
                      if (delta !== moving.delta) setDrag({ ...moving, delta });
                    }}
                    onPointerCancel={() => setDrag(null)}
                    onPointerUp={(e) => {
                      if (!moving) return;
                      setDrag(null);
                      const delta = Math.round(
                        (e.clientX - moving.x) / moving.unit,
                      );
                      if (delta) nudge(task, delta, moving.resize);
                      else open(task);
                    }}
                    onClick={(e) => {
                      if (!e.detail && !locked) open(task);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft")
                        return;
                      e.preventDefault();
                      if (!e.repeat)
                        nudge(
                          task,
                          e.key === "ArrowRight" ? 1 : -1,
                          e.shiftKey,
                        );
                    }}
                  >
                    <span>{task.title}</span>
                    {!viewer && <i data-resize="" aria-hidden />}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </Shell>
  );
}
