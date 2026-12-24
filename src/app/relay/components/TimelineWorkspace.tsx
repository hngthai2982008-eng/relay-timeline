"use client";

import { useMemo, useState } from "react";
import {
  MONTH_WEEKS,
  TEAM_MEMBERS,
  TODAY_DAY_INDEX,
  TOTAL_TIMELINE_DAYS,
  TWO_DAY_TICKS,
  formatDayLabel,
  formatRangeLabel,
  type RelayProject,
  type TaskIconType,
  type TaskStatus,
  type TeamMember,
  type TimelineTask,
  type TrackColor,
} from "../data";
import {
  ChevronIcon,
  CloseIcon,
  ExpandIcon,
  LinkChainIcon,
  MilestoneViewIcon,
  PlusIcon,
  ResetIcon,
  SidebarToggleIcon,
  TaskGlyph,
  TimelineViewIcon,
  WorkloadViewIcon,
} from "./RelayIcons";
import styles from "../relay.module.css";

export type WorkspaceView = "timeline" | "workload" | "milestones";
export type TimelineZoom = "month" | "week";
export type StatusFilter = "all" | "active" | "at-risk" | "done";

export interface TimelineWorkspaceProps {
  projects: RelayProject[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  zoom: TimelineZoom;
  onChangeZoom: (zoom: TimelineZoom) => void;
  showDependencies: boolean;
  onToggleDependencies: () => void;
  selectedTaskId: string | null;
  onSelectTask: (taskId: string | null) => void;
  onUpdateTask: (projectId: string, taskId: string, patch: Partial<TimelineTask>) => void;
  onAddTask: (projectId: string, task: Omit<TimelineTask, "id">) => void;
  onDeleteTask: (projectId: string, taskId: string) => void;
  isDirty: boolean;
  onResetDemo: () => void;
  isFullscreen?: boolean;
  onOpenFullscreen?: () => void;
}

const PHASE_ROW_HEIGHT = 32;
const TASK_ROW_HEIGHT = 44;

const STATUS_LABELS: Record<TaskStatus, string> = {
  planned: "Planned",
  "in-progress": "In progress",
  "in-review": "In review",
  "at-risk": "At risk",
  done: "Done",
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  planned: "in-progress",
  "in-progress": "in-review",
  "in-review": "done",
  "at-risk": "in-progress",
  done: "planned",
};

const TRACK_COLORS: { id: TrackColor; label: string }[] = [
  { id: "cobalt", label: "Cobalt" },
  { id: "coral", label: "Coral" },
  { id: "yellow", label: "Yellow" },
  { id: "ink", label: "Ink" },
  { id: "teal", label: "Teal" },
];

function getAvatarClass(accent: TrackColor): string {
  switch (accent) {
    case "cobalt":
      return styles.avatarCobalt;
    case "coral":
      return styles.avatarCoral;
    case "yellow":
      return styles.avatarYellow;
    case "ink":
      return styles.avatarInk;
    case "teal":
      return styles.avatarTeal;
  }
}

function getSwatchClass(accent: TrackColor): string {
  switch (accent) {
    case "cobalt":
      return styles.swatchCobalt;
    case "coral":
      return styles.swatchCoral;
    case "yellow":
      return styles.swatchYellow;
    case "ink":
      return styles.swatchInk;
    case "teal":
      return styles.swatchTeal;
  }
}

function getBarClass(color: TrackColor): string {
  switch (color) {
    case "cobalt":
      return styles.barCobalt;
    case "coral":
      return styles.barCoral;
    case "yellow":
      return styles.barYellow;
    case "ink":
      return styles.barInk;
    case "teal":
      return styles.barTeal;
  }
}

function getStatusDotClass(status: TaskStatus): string {
  switch (status) {
    case "planned":
      return styles.statusPlanned;
    case "in-progress":
      return styles.statusInProgress;
    case "in-review":
      return styles.statusInReview;
    case "at-risk":
      return styles.statusAtRisk;
    case "done":
      return styles.statusDone;
  }
}

export function TimelineWorkspace({
  projects,
  activeProjectId,
  onSelectProject,
  activeView,
  onChangeView,
  zoom,
  onChangeZoom,
  showDependencies,
  onToggleDependencies,
  selectedTaskId,
  onSelectTask,
  onUpdateTask,
  onAddTask,
  onDeleteTask,
  isDirty,
  onResetDemo,
  isFullscreen = false,
  onOpenFullscreen,
}: TimelineWorkspaceProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [ownerFilter, setOwnerFilter] = useState<string | null>(null);
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Local state for inline New Task panel
  const [newTitle, setNewTitle] = useState("");
  const [newPhase, setNewPhase] = useState("");
  const [newOwnerId, setNewOwnerId] = useState("ak");
  const [newStartDay, setNewStartDay] = useState(18);
  const [newDuration, setNewDuration] = useState(7);
  const [newColor, setNewColor] = useState<TrackColor>("cobalt");
  const [newKind, setNewKind] = useState<"task" | "milestone">("task");

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const memberMap = useMemo(() => {
    const map = new Map<string, TeamMember>();
    for (const member of TEAM_MEMBERS) {
      map.set(member.id, member);
    }
    return map;
  }, []);

  const phases = useMemo(() => {
    const unique: string[] = [];
    for (const task of activeProject.tasks) {
      if (!unique.includes(task.phase)) {
        unique.push(task.phase);
      }
    }
    return unique;
  }, [activeProject]);

  const filteredTasks = useMemo(() => {
    return activeProject.tasks.filter((task) => {
      if (ownerFilter && task.ownerId !== ownerFilter) return false;
      if (statusFilter === "active") {
        return task.status === "in-progress" || task.status === "in-review";
      }
      if (statusFilter === "at-risk") {
        return task.status === "at-risk";
      }
      if (statusFilter === "done") {
        return task.status === "done";
      }
      return true;
    });
  }, [activeProject.tasks, ownerFilter, statusFilter]);

  const selectedTask = useMemo(
    () => activeProject.tasks.find((task) => task.id === selectedTaskId) ?? null,
    [activeProject.tasks, selectedTaskId]
  );

  const metrics = useMemo(() => {
    const total = activeProject.tasks.length;
    const atRisk = activeProject.tasks.filter((task) => task.status === "at-risk").length;
    const milestones = activeProject.tasks.filter((task) => task.kind === "milestone").length;
    const avgProgress =
      total === 0
        ? 0
        : Math.round(
            activeProject.tasks.reduce((sum, task) => sum + task.progress, 0) / total
          );
    return { total, atRisk, milestones, avgProgress };
  }, [activeProject.tasks]);

  // Build ordered visual rows and dependency SVG paths
  const { visualRows, totalHeight, dependencyPaths } = useMemo(() => {
    type RowItem =
      | { type: "phase"; phase: string; count: number; key: string }
      | { type: "task"; task: TimelineTask; key: string };

    const rows: RowItem[] = [];
    const taskCenterY = new Map<string, number>();
    const visibleTaskById = new Map<string, TimelineTask>();
    let y = 0;

    for (const phase of phases) {
      const phaseTasks = filteredTasks.filter((task) => task.phase === phase);
      if (phaseTasks.length === 0) continue;

      const phaseKey = `${activeProject.id}:${phase}`;
      const isPhaseCollapsed = Boolean(collapsedPhases[phaseKey]);
      rows.push({ type: "phase", phase, count: phaseTasks.length, key: phaseKey });
      y += PHASE_ROW_HEIGHT;

      if (!isPhaseCollapsed) {
        for (const task of phaseTasks) {
          rows.push({ type: "task", task, key: task.id });
          taskCenterY.set(task.id, y + TASK_ROW_HEIGHT / 2);
          visibleTaskById.set(task.id, task);
          y += TASK_ROW_HEIGHT;
        }
      }
    }

    const paths: { id: string; d: string; highlighted: boolean; isRisk: boolean }[] = [];
    for (const task of visibleTaskById.values()) {
      if (!task.dependsOn) continue;
      const fromTask = visibleTaskById.get(task.dependsOn);
      if (!fromTask) continue;

      const y1 = taskCenterY.get(fromTask.id);
      const y2 = taskCenterY.get(task.id);
      if (y1 === undefined || y2 === undefined) continue;

      const fromEndDay =
        fromTask.kind === "milestone"
          ? fromTask.startDay + 0.35
          : fromTask.startDay + fromTask.duration;
      const x1 = (fromEndDay / TOTAL_TIMELINE_DAYS) * 1000;
      const x2 = (task.startDay / TOTAL_TIMELINE_DAYS) * 1000;
      const elbowX = x2 > x1 + 14 ? x1 + (x2 - x1) * 0.5 : x1 + 12;

      const d =
        x2 > x1 + 6
          ? `M ${x1.toFixed(1)} ${y1} L ${elbowX.toFixed(1)} ${y1} L ${elbowX.toFixed(1)} ${y2} L ${x2.toFixed(1)} ${y2}`
          : `M ${x1.toFixed(1)} ${y1} L ${(x1 + 10).toFixed(1)} ${y1} L ${(x1 + 10).toFixed(1)} ${(y1 + y2) / 2} L ${(x2 - 10).toFixed(1)} ${(y1 + y2) / 2} L ${(x2 - 10).toFixed(1)} ${y2} L ${x2.toFixed(1)} ${y2}`;

      paths.push({
        id: `${fromTask.id}-${task.id}`,
        d,
        highlighted: selectedTaskId === task.id || selectedTaskId === fromTask.id,
        isRisk: task.status === "at-risk" || fromTask.status === "at-risk",
      });
    }

    return {
      visualRows: rows,
      totalHeight: Math.max(y, 120),
      dependencyPaths: paths,
    };
  }, [activeProject.id, collapsedPhases, filteredTasks, phases, selectedTaskId]);

  const todayPct = ((TODAY_DAY_INDEX + 0.5) / TOTAL_TIMELINE_DAYS) * 100;
  const inspectorOpen = isAddingTask || selectedTask !== null;

  const bodyGridClass = useMemo(() => {
    if (sidebarCollapsed && inspectorOpen) return styles.appBodyCollapsedWithInspector;
    if (sidebarCollapsed) return styles.appBodyCollapsed;
    if (inspectorOpen) return styles.appBodyWithInspector;
    return "";
  }, [sidebarCollapsed, inspectorOpen]);

  function handleOpenAddPanel() {
    setNewPhase(phases[0] ?? "Delivery");
    setNewTitle("");
    setNewKind("task");
    onSelectTask(null);
    setIsAddingTask(true);
  }

  function handleSubmitNewTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    const iconByKind: TaskIconType =
      newKind === "milestone"
        ? "flag"
        : newColor === "yellow"
          ? "design"
          : newColor === "teal"
            ? "qa"
            : "code";

    onAddTask(activeProject.id, {
      phase: newPhase || phases[0] || "Delivery",
      title: trimmed,
      ownerId: newOwnerId,
      startDay: Math.max(0, Math.min(TOTAL_TIMELINE_DAYS - 2, newStartDay)),
      duration: newKind === "milestone" ? 1 : Math.max(2, Math.min(18, newDuration)),
      progress: newKind === "milestone" ? 0 : 15,
      color: newKind === "milestone" ? "coral" : newColor,
      status: "planned",
      kind: newKind,
      icon: iconByKind,
      weeklyHours: newKind === "milestone" ? 4 : 14,
      note: "Added locally during this interactive session.",
    });

    setNewTitle("");
    setIsAddingTask(false);
  }

  function handleSelectBar(taskId: string) {
    setIsAddingTask(false);
    onSelectTask(selectedTaskId === taskId ? null : taskId);
  }

  function togglePhase(phaseKey: string) {
    setCollapsedPhases((prev) => ({
      ...prev,
      [phaseKey]: !prev[phaseKey],
    }));
  }

  function shiftTask(task: TimelineTask, deltaDays: number) {
    const maxStart =
      task.kind === "milestone"
        ? TOTAL_TIMELINE_DAYS - 1
        : TOTAL_TIMELINE_DAYS - task.duration;
    const nextStart = Math.max(0, Math.min(maxStart, task.startDay + deltaDays));
    onUpdateTask(activeProject.id, task.id, { startDay: nextStart });
  }

  function resizeTask(task: TimelineTask, deltaDays: number) {
    if (task.kind === "milestone") return;
    const maxDur = TOTAL_TIMELINE_DAYS - task.startDay;
    const nextDuration = Math.max(2, Math.min(maxDur, task.duration + deltaDays));
    onUpdateTask(activeProject.id, task.id, { duration: nextDuration });
  }

  return (
    <div
      className={`${styles.workspaceShell} ${isFullscreen ? styles.workspaceShellFullscreen : ""}`}
      role="region"
      aria-label="Relay interactive project timeline workspace"
    >
      {/* Top App Toolbar */}
      <div className={styles.appTopBar}>
        <div className={styles.appTopLeft}>
          <button
            type="button"
            className={styles.iconSquareBtn}
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? "Show workspace sidebar" : "Hide workspace sidebar"}
            aria-pressed={!sidebarCollapsed}
            title={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
          >
            <SidebarToggleIcon />
          </button>

          <div className={styles.breadcrumbGroup}>
            <span className={styles.projectCode}>{activeProject.code}</span>
            <h2 className={styles.projectTitle}>{activeProject.name}</h2>
            <span
              className={`${styles.healthPill} ${
                metrics.atRisk > 0 ? styles.healthPillRisk : styles.healthPillOk
              }`}
            >
              <span className={styles.healthDot} aria-hidden="true" />
              {metrics.atRisk > 0 ? `${metrics.atRisk} at risk` : "On track"}
            </span>
          </div>
        </div>

        <div className={styles.appControls}>
          {/* View Mode Segmented Switcher */}
          <div className={styles.segmented} role="group" aria-label="Workspace view">
            <button
              type="button"
              className={`${styles.segBtn} ${activeView === "timeline" ? styles.segBtnActive : ""}`}
              aria-pressed={activeView === "timeline"}
              onClick={() => onChangeView("timeline")}
            >
              <TimelineViewIcon size={14} />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              className={`${styles.segBtn} ${activeView === "workload" ? styles.segBtnActive : ""}`}
              aria-pressed={activeView === "workload"}
              onClick={() => onChangeView("workload")}
            >
              <WorkloadViewIcon size={14} />
              <span>Workload</span>
            </button>
            <button
              type="button"
              className={`${styles.segBtn} ${activeView === "milestones" ? styles.segBtnActive : ""}`}
              aria-pressed={activeView === "milestones"}
              onClick={() => onChangeView("milestones")}
            >
              <MilestoneViewIcon size={14} />
              <span>Milestones</span>
            </button>
          </div>

          {/* Zoom Scale Toggle (Timeline only) */}
          {activeView === "timeline" ? (
            <div className={styles.segmented} role="group" aria-label="Timeline date scale">
              <button
                type="button"
                className={`${styles.segBtn} ${zoom === "month" ? styles.segBtnActive : ""}`}
                aria-pressed={zoom === "month"}
                onClick={() => onChangeZoom("month")}
              >
                Month
              </button>
              <button
                type="button"
                className={`${styles.segBtn} ${zoom === "week" ? styles.segBtnActive : ""}`}
                aria-pressed={zoom === "week"}
                onClick={() => onChangeZoom("week")}
              >
                Week
              </button>
            </div>
          ) : null}

          {activeView === "timeline" ? (
            <button
              type="button"
              className={`${styles.toolbarBtn} ${showDependencies ? styles.toolbarBtnActive : ""}`}
              aria-pressed={showDependencies}
              onClick={onToggleDependencies}
            >
              <LinkChainIcon size={13} />
              <span>Links</span>
            </button>
          ) : null}

          <button
            type="button"
            className={styles.toolbarAddBtn}
            onClick={handleOpenAddPanel}
          >
            <PlusIcon size={13} />
            <span>Add task</span>
          </button>

          {!isFullscreen && onOpenFullscreen ? (
            <button
              type="button"
              className={styles.iconSquareBtn}
              onClick={onOpenFullscreen}
              aria-label="Open full-screen live demo"
              title="Open full-screen live demo"
            >
              <ExpandIcon size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Compact Project & Team Switcher for narrow viewports (< 900px) */}
      <div className={styles.compactSwitchBar}>
        <label htmlFor={`compact-proj-${isFullscreen ? "fs" : "inline"}`} className={styles.fieldLabel}>
          Project
        </label>
        <select
          id={`compact-proj-${isFullscreen ? "fs" : "inline"}`}
          className={styles.compactProjectSelect}
          value={activeProject.id}
          onChange={(event) => {
            onSelectProject(event.target.value);
            setIsAddingTask(false);
          }}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name} ({project.code})
            </option>
          ))}
        </select>

        <div className={styles.compactAvatarRow} role="group" aria-label="Filter by team member">
          {TEAM_MEMBERS.map((member) => {
            const active = ownerFilter === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setOwnerFilter(active ? null : member.id)}
                className={`${styles.filterChip} ${active ? styles.filterChipActive : ""}`}
                aria-pressed={active}
                title={`Filter by ${member.name}`}
              >
                {member.initials}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workspace Grid: Sidebar + Active Canvas + Inspector */}
      <div className={`${styles.appBody} ${bodyGridClass}`}>
        {/* Detailed Sidebar */}
        {!sidebarCollapsed ? (
          <aside className={styles.sidebar} aria-label="Projects and team">
            <div className={styles.sidebarSection}>
              <p className={styles.sidebarHeading}>Projects</p>
              {projects.map((project) => {
                const isSelected = project.id === activeProject.id;
                return (
                  <button
                    key={project.id}
                    type="button"
                    className={`${styles.sidebarItem} ${isSelected ? styles.sidebarItemActive : ""}`}
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => {
                      onSelectProject(project.id);
                      setIsAddingTask(false);
                    }}
                  >
                    <span className={styles.sidebarItemLeft}>
                      <span
                        className={`${styles.projectSwatch} ${getSwatchClass(project.accent)}`}
                        aria-hidden="true"
                      />
                      <span className={styles.sidebarItemText}>{project.name}</span>
                    </span>
                    <span className={styles.countBadge}>{project.tasks.length}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.sidebarSection}>
              <p className={styles.sidebarHeading}>Quick filters</p>
              <button
                type="button"
                className={`${styles.sidebarItem} ${
                  statusFilter === "all" && !ownerFilter ? styles.sidebarItemActive : ""
                }`}
                onClick={() => {
                  setStatusFilter("all");
                  setOwnerFilter(null);
                  onChangeView("timeline");
                }}
              >
                <span className={styles.sidebarItemLeft}>
                  <TimelineViewIcon size={13} />
                  <span>All schedule items</span>
                </span>
                <span className={styles.countBadge}>{metrics.total}</span>
              </button>
              <button
                type="button"
                className={`${styles.sidebarItem} ${
                  statusFilter === "at-risk" ? styles.sidebarItemActive : ""
                }`}
                onClick={() => {
                  setStatusFilter(statusFilter === "at-risk" ? "all" : "at-risk");
                  onChangeView("timeline");
                }}
              >
                <span className={styles.sidebarItemLeft}>
                  <span className={`${styles.statusDot} ${styles.statusAtRisk}`} aria-hidden="true" />
                  <span>At risk</span>
                </span>
                <span className={styles.countBadge}>{metrics.atRisk}</span>
              </button>
              <button
                type="button"
                className={`${styles.sidebarItem} ${
                  activeView === "milestones" ? styles.sidebarItemActive : ""
                }`}
                onClick={() => onChangeView("milestones")}
              >
                <span className={styles.sidebarItemLeft}>
                  <MilestoneViewIcon size={13} />
                  <span>Milestones</span>
                </span>
                <span className={styles.countBadge}>{metrics.milestones}</span>
              </button>
            </div>

            <div className={styles.sidebarSection}>
              <p className={styles.sidebarHeading}>Team ({TEAM_MEMBERS.length})</p>
              {TEAM_MEMBERS.map((member) => {
                const isActive = ownerFilter === member.id;
                const taskCount = activeProject.tasks.filter(
                  (task) => task.ownerId === member.id
                ).length;
                return (
                  <button
                    key={member.id}
                    type="button"
                    className={`${styles.memberBtn} ${isActive ? styles.memberBtnActive : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setOwnerFilter(isActive ? null : member.id)}
                  >
                    <span className={styles.sidebarItemLeft}>
                      <span className={`${styles.avatar} ${getAvatarClass(member.accent)}`}>
                        {member.initials}
                      </span>
                      <span className={styles.memberMeta}>
                        <span className={styles.memberName}>{member.name}</span>
                        <span className={styles.memberRole}>{member.role}</span>
                      </span>
                    </span>
                    <span className={styles.countBadge}>{taskCount}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        {/* Center Canvas */}
        <div className={styles.canvasWrap}>
          {/* Filter Bar */}
          <div className={styles.filterStrip}>
            <div className={styles.filterPills} role="group" aria-label="Filter tasks by status">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "active", label: "In flight" },
                  { id: "at-risk", label: "At risk" },
                  { id: "done", label: "Done" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.filterChip} ${
                    statusFilter === item.id ? styles.filterChipActive : ""
                  }`}
                  aria-pressed={statusFilter === item.id}
                  onClick={() => setStatusFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}

              {ownerFilter ? (
                <button
                  type="button"
                  className={`${styles.filterChip} ${styles.filterChipActive}`}
                  onClick={() => setOwnerFilter(null)}
                >
                  <span>Owner: {memberMap.get(ownerFilter)?.name}</span>
                  <CloseIcon size={11} />
                </button>
              ) : null}
            </div>

            <span className={styles.filterHint}>
              {activeView === "timeline"
                ? "Click any bar to shift dates or edit"
                : activeView === "workload"
                  ? "Weekly hours against capacity"
                  : "Click status to cycle readiness"}
            </span>
          </div>

          {/* VIEW 1: TIMELINE GANTT */}
          {activeView === "timeline" ? (
            <div className={styles.ganttScroll}>
              <div
                className={`${styles.ganttBoard} ${zoom === "week" ? styles.ganttBoardWeek : ""}`}
              >
                {/* Synchronized Sticky Date Header */}
                <div className={styles.ganttHeaderRow}>
                  <div className={styles.ganttCorner}>
                    <span>Deliverable</span>
                    <span>Owner</span>
                  </div>
                  <div className={styles.dateHeaderGrid}>
                    <div className={styles.monthBand}>
                      <div className={styles.monthCell}>May 2026</div>
                      <div className={styles.monthCell}>June 2026</div>
                    </div>

                    {zoom === "month" ? (
                      <div className={styles.weekTicks}>
                        {MONTH_WEEKS.map((week) => (
                          <div key={week.label} className={styles.tickCell}>
                            <span>{week.label}</span>
                            <span className={styles.tickWeekCode}>{week.shortLabel}</span>
                          </div>
                        ))}
                        <span
                          className={styles.todayHeaderFlag}
                          style={{ left: `${todayPct}%` }}
                        >
                          Today · May 21
                        </span>
                      </div>
                    ) : (
                      <div className={styles.twoDayTicks}>
                        {TWO_DAY_TICKS.map((tick) => (
                          <div key={tick.day} className={styles.tickCell}>
                            <span>{tick.label}</span>
                          </div>
                        ))}
                        <span
                          className={styles.todayHeaderFlag}
                          style={{ left: `${todayPct}%` }}
                        >
                          Today
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Gantt Rows + Vertical Gridlines + Dependencies + Today Marker */}
                {visualRows.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p style={{ margin: 0 }}>No tasks match the active filter.</p>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => {
                        setStatusFilter("all");
                        setOwnerFilter(null);
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <div className={styles.ganttRowsArea}>
                    {/* Vertical column lines aligned exactly to date ticks */}
                    <div
                      className={`${styles.gridColumnsOverlay} ${
                        zoom === "month" ? styles.gridColumns6 : styles.gridColumns18
                      }`}
                      aria-hidden="true"
                    >
                      {zoom === "month"
                        ? MONTH_WEEKS.map((week, idx) => (
                            <div
                              key={week.label}
                              className={`${styles.gridColumnLine} ${
                                idx % 2 === 1 ? styles.gridColumnTint : ""
                              }`}
                            />
                          ))
                        : TWO_DAY_TICKS.map((tick, idx) => (
                            <div
                              key={tick.day}
                              className={`${styles.gridColumnLine} ${
                                idx % 3 === 2 ? styles.gridColumnTint : ""
                              }`}
                            />
                          ))}
                      <div
                        className={styles.todayLine}
                        style={{ left: `${todayPct}%` }}
                      />
                    </div>

                    {/* Orthogonal SVG Dependencies Layer */}
                    {showDependencies && dependencyPaths.length > 0 ? (
                      <svg
                        className={styles.dependencySvg}
                        viewBox={`0 0 1000 ${totalHeight}`}
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        {dependencyPaths.map((edge) => (
                          <path
                            key={edge.id}
                            d={edge.d}
                            fill="none"
                            stroke={
                              edge.highlighted
                                ? "#1647D6"
                                : edge.isRisk
                                  ? "#E8543E"
                                  : "#9B968A"
                            }
                            strokeWidth={edge.highlighted ? 2 : 1.35}
                            strokeDasharray={edge.isRisk ? "4 3" : undefined}
                            vectorEffect="non-scaling-stroke"
                          />
                        ))}
                      </svg>
                    ) : null}

                    {/* Phase & Task Rows */}
                    {visualRows.map((row) => {
                      if (row.type === "phase") {
                        const isCollapsed = Boolean(collapsedPhases[row.key]);
                        return (
                          <div key={row.key} className={styles.phaseRow}>
                            <button
                              type="button"
                              className={styles.phaseLabelBtn}
                              aria-expanded={!isCollapsed}
                              onClick={() => togglePhase(row.key)}
                            >
                              <span className={styles.phaseLabelLeft}>
                                <ChevronIcon size={12} rotated={!isCollapsed} />
                                <span>{row.phase}</span>
                              </span>
                              <span className={styles.countBadge}>{row.count}</span>
                            </button>
                            <div className={styles.phaseGridTrack} />
                          </div>
                        );
                      }

                      const { task } = row;
                      const owner = memberMap.get(task.ownerId) ?? TEAM_MEMBERS[0];
                      const isSelected = selectedTaskId === task.id;
                      const leftPct = (task.startDay / TOTAL_TIMELINE_DAYS) * 100;
                      const widthPct = (task.duration / TOTAL_TIMELINE_DAYS) * 100;

                      return (
                        <div
                          key={task.id}
                          className={`${styles.taskRow} ${
                            isSelected ? styles.taskRowSelected : ""
                          }`}
                        >
                          <button
                            type="button"
                            className={styles.taskRowLabel}
                            onClick={() => handleSelectBar(task.id)}
                            aria-pressed={isSelected}
                          >
                            <span className={styles.taskRowTitleWrap}>
                              <span
                                className={`${styles.statusDot} ${getStatusDotClass(task.status)}`}
                                aria-hidden="true"
                              />
                              <span className={styles.taskRowTitle}>{task.title}</span>
                            </span>
                            <span
                              className={`${styles.avatar} ${styles.avatarSm} ${getAvatarClass(
                                owner.accent
                              )}`}
                              title={`${owner.name} (${owner.role})`}
                            >
                              {owner.initials}
                            </span>
                          </button>

                          <div className={styles.trackCell}>
                            {task.kind === "milestone" ? (
                              <button
                                type="button"
                                className={`${styles.milestoneBtn} ${
                                  leftPct > 70 ? styles.milestoneBtnEnd : ""
                                } ${isSelected ? styles.milestoneBtnSelected : ""}`}
                                style={{ left: `${leftPct}%` }}
                                onClick={() => handleSelectBar(task.id)}
                                aria-label={`Milestone ${task.title}, ${formatDayLabel(
                                  task.startDay
                                )}, owner ${owner.name}`}
                              >
                                <span className={styles.milestoneDiamond} aria-hidden="true" />
                                <span className={styles.milestoneText}>
                                  {task.title} · {formatDayLabel(task.startDay)}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.taskBar} ${getBarClass(task.color)} ${
                                  isSelected ? styles.taskBarSelected : ""
                                }`}
                                style={{
                                  left: `${leftPct}%`,
                                  width: `min(${(100 - leftPct).toFixed(2)}%, max(64px, ${widthPct}%))`,
                                }}
                                onClick={() => handleSelectBar(task.id)}
                              >
                                <span
                                  className={styles.barProgressFill}
                                  style={{ width: `${task.progress}%` }}
                                  aria-hidden="true"
                                />
                                <span className={styles.barContent}>
                                  <TaskGlyph kind={task.icon} size={12} />
                                  <span className={styles.barTitle}>{task.title}</span>
                                </span>
                                <span className={styles.barMeta}> {task.progress}%</span>
                                <span className="sr-only">complete, {formatRangeLabel(task.startDay,task.duration,task.kind)}, assigned to {owner.name}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* VIEW 2: TEAM WORKLOAD */}
          {activeView === "workload" ? (
            <div className={styles.workloadList}>
              {TEAM_MEMBERS.filter((m) => !ownerFilter || m.id === ownerFilter).map((member) => {
                const assigned = filteredTasks.filter((task) => task.ownerId === member.id);
                const allocatedHours = assigned.reduce(
                  (sum, task) => sum + (task.status === "done" ? 0 : task.weeklyHours),
                  0
                );
                const pct = Math.round((allocatedHours / member.weeklyCapacity) * 100);
                const fillClass =
                  pct > 100
                    ? styles.capacityOver
                    : pct >= 80
                      ? styles.capacityHigh
                      : styles.capacityNormal;

                return (
                  <div key={member.id} className={styles.workloadCard}>
                    <div className={styles.workloadTop}>
                      <div className={styles.workloadPerson}>
                        <span className={`${styles.avatar} ${getAvatarClass(member.accent)}`}>
                          {member.initials}
                        </span>
                        <div>
                          <div className={styles.memberName}>{member.name}</div>
                          <div className={styles.memberRole}>{member.role}</div>
                        </div>
                      </div>
                      <div className={styles.workloadStat}>
                        <span>
                          {allocatedHours}h / {member.weeklyCapacity}h active
                        </span>
                        <span
                          className={`${styles.healthPill} ${
                            pct > 100 ? styles.healthPillRisk : styles.healthPillOk
                          }`}
                        >
                          {pct}% load
                        </span>
                      </div>
                    </div>

                    <div className={styles.capacityTrack} aria-hidden="true">
                      <div
                        className={`${styles.capacityFill} ${fillClass}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className={styles.workloadChips}>
                      {assigned.length === 0 ? (
                        <span className={styles.memberRole}>No active items in this filter</span>
                      ) : (
                        assigned.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            className={styles.workloadTaskChip}
                            onClick={() => handleSelectBar(task.id)}
                          >
                            <span
                              className={`${styles.projectSwatch} ${getSwatchClass(task.color)}`}
                              aria-hidden="true"
                            />
                            <span>{task.title}</span>
                            <span className={styles.countBadge}>
                              {formatRangeLabel(task.startDay, task.duration, task.kind)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* VIEW 3: MILESTONES & DELIVERABLES LEDGER */}
          {activeView === "milestones" ? (
            <div className={styles.milestonesWrap}>
              <table className={styles.milestonesTable}>
                <thead>
                  <tr>
                    <th>Deliverable</th>
                    <th>Phase</th>
                    <th>Owner</th>
                    <th>Schedule</th>
                    <th>Progress</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map((task) => {
                    const owner = memberMap.get(task.ownerId) ?? TEAM_MEMBERS[0];
                    return (
                      <tr key={task.id}>
                        <td>
                          <button
                            type="button"
                            className={styles.resetLinkBtn}
                            style={{ color: "#111214", padding: 0, textAlign: "left" }}
                            onClick={() => handleSelectBar(task.id)}
                          >
                            <span
                              className={`${styles.projectSwatch} ${getSwatchClass(task.color)}`}
                              aria-hidden="true"
                            />
                            <span>
                              {task.kind === "milestone" ? "◆ " : ""}
                              {task.title}
                            </span>
                          </button>
                        </td>
                        <td>{task.phase}</td>
                        <td>
                          <span className={styles.sidebarItemLeft}>
                            <span
                              className={`${styles.avatar} ${styles.avatarSm} ${getAvatarClass(
                                owner.accent
                              )}`}
                            >
                              {owner.initials}
                            </span>
                            <span>{owner.name}</span>
                          </span>
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                          {formatRangeLabel(task.startDay, task.duration, task.kind)}
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums" }}>{task.progress}%</td>
                        <td>
                          <button
                            type="button"
                            className={styles.statusToggleBtn}
                            onClick={() =>
                              onUpdateTask(activeProject.id, task.id, {
                                status: NEXT_STATUS[task.status],
                                progress:
                                  NEXT_STATUS[task.status] === "done"
                                    ? 100
                                    : NEXT_STATUS[task.status] === "planned"
                                      ? 0
                                      : Math.max(25, task.progress),
                              })
                            }
                            title="Click to cycle status"
                          >
                            <span
                              className={`${styles.statusDot} ${getStatusDotClass(task.status)}`}
                              aria-hidden="true"
                            />
                            <span>{STATUS_LABELS[task.status]}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        {/* Right Side Panel: Add New Task Form OR Selected Task Inspector */}
        {isAddingTask ? (
          <aside className={styles.inspector} aria-label="Add new timeline task">
            <div className={styles.inspectorHeader}>
              <div>
                <h3 className={styles.inspectorTitle}>New timeline item</h3>
                <p className={styles.inspectorSub}>Added locally to {activeProject.name}</p>
              </div>
              <button
                type="button"
                className={styles.iconSquareBtn}
                onClick={() => setIsAddingTask(false)}
                aria-label="Close new task panel"
              >
                <CloseIcon size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmitNewTask} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="relay-new-title">
                  Task title
                </label>
                <input
                  id="relay-new-title"
                  type="text"
                  required
                  maxLength={48}
                  placeholder="e.g. Audit webhook retries"
                  className={styles.fieldInput}
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="relay-new-phase">
                  Phase
                </label>
                <select
                  id="relay-new-phase"
                  className={styles.fieldSelect}
                  value={newPhase}
                  onChange={(event) => setNewPhase(event.target.value)}
                >
                  {phases.map((phase) => (
                    <option key={phase} value={phase}>
                      {phase}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="relay-new-owner">
                  Assignee
                </label>
                <select
                  id="relay-new-owner"
                  className={styles.fieldSelect}
                  value={newOwnerId}
                  onChange={(event) => setNewOwnerId(event.target.value)}
                >
                  {TEAM_MEMBERS.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} ({member.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.nudgeRow}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="relay-new-kind">
                    Type
                  </label>
                  <select
                    id="relay-new-kind"
                    className={styles.fieldSelect}
                    value={newKind}
                    onChange={(event) =>
                      setNewKind(event.target.value === "milestone" ? "milestone" : "task")
                    }
                  >
                    <option value="task">Task bar</option>
                    <option value="milestone">Milestone</option>
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="relay-new-start">
                    Start ({formatDayLabel(newStartDay)})
                  </label>
                  <input
                    id="relay-new-start"
                    type="range"
                    min={0}
                    max={36}
                    value={newStartDay}
                    onChange={(event) => setNewStartDay(Number(event.target.value))}
                    className={styles.rangeInput}
                  />
                </div>
              </div>

              {newKind === "task" ? (
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="relay-new-duration">
                    Duration: {newDuration} days
                  </label>
                  <input
                    id="relay-new-duration"
                    type="range"
                    min={3}
                    max={16}
                    value={newDuration}
                    onChange={(event) => setNewDuration(Number(event.target.value))}
                    className={styles.rangeInput}
                  />
                </div>
              ) : null}

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Bar color</span>
                <div className={styles.swatchRow}>
                  {TRACK_COLORS.map((swatch) => (
                    <button
                      key={swatch.id}
                      type="button"
                      className={`${styles.swatchChoice} ${getSwatchClass(swatch.id)} ${
                        newColor === swatch.id ? styles.swatchChoiceActive : ""
                      }`}
                      aria-label={`Color ${swatch.label}`}
                      aria-pressed={newColor === swatch.id}
                      onClick={() => setNewColor(swatch.id)}
                    />
                  ))}
                </div>
              </div>

              <button type="submit" className={styles.btnPrimary} style={{ width: "100%" }}>
                Add to timeline
              </button>
            </form>
          </aside>
        ) : selectedTask ? (
          <aside className={styles.inspector} aria-label="Selected task details">
            <div className={styles.inspectorHeader}>
              <div>
                <h3 className={styles.inspectorTitle}>{selectedTask.title}</h3>
                <p className={styles.inspectorSub}>
                  {selectedTask.phase} ·{" "}
                  {formatRangeLabel(
                    selectedTask.startDay,
                    selectedTask.duration,
                    selectedTask.kind
                  )}
                </p>
              </div>
              <button
                type="button"
                className={styles.iconSquareBtn}
                onClick={() => onSelectTask(null)}
                aria-label="Close inspector"
              >
                <CloseIcon size={14} />
              </button>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="relay-edit-status">
                Status
              </label>
              <select
                id="relay-edit-status"
                className={styles.fieldSelect}
                value={selectedTask.status}
                onChange={(event) => {
                  const nextStatus = event.target.value as TaskStatus;
                  onUpdateTask(activeProject.id, selectedTask.id, {
                    status: nextStatus,
                    progress: nextStatus === "done" ? 100 : selectedTask.progress,
                  });
                }}
              >
                {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((statusKey) => (
                  <option key={statusKey} value={statusKey}>
                    {STATUS_LABELS[statusKey]}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="relay-edit-owner">
                Assignee
              </label>
              <select
                id="relay-edit-owner"
                className={styles.fieldSelect}
                value={selectedTask.ownerId}
                onChange={(event) =>
                  onUpdateTask(activeProject.id, selectedTask.id, {
                    ownerId: event.target.value,
                  })
                }
              >
                {TEAM_MEMBERS.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {member.role}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Shift schedule</span>
              <div className={styles.nudgeRow}>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => shiftTask(selectedTask, -2)}
                  disabled={selectedTask.startDay <= 0}
                >
                  Move -2d
                </button>
                <button
                  type="button"
                  className={styles.nudgeBtn}
                  onClick={() => shiftTask(selectedTask, 2)}
                  disabled={
                    selectedTask.startDay +
                      (selectedTask.kind === "milestone" ? 1 : selectedTask.duration) >=
                    TOTAL_TIMELINE_DAYS
                  }
                >
                  Move +2d
                </button>
              </div>
              {selectedTask.kind === "task" ? (
                <div className={styles.nudgeRow}>
                  <button
                    type="button"
                    className={styles.nudgeBtn}
                    onClick={() => resizeTask(selectedTask, -2)}
                    disabled={selectedTask.duration <= 2}
                  >
                    Shorter -2d
                  </button>
                  <button
                    type="button"
                    className={styles.nudgeBtn}
                    onClick={() => resizeTask(selectedTask, 2)}
                    disabled={selectedTask.startDay + selectedTask.duration >= TOTAL_TIMELINE_DAYS}
                  >
                    Longer +2d
                  </button>
                </div>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="relay-edit-progress">
                Completion: {selectedTask.progress}%
              </label>
              <input
                id="relay-edit-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={selectedTask.progress}
                onChange={(event) => {
                  const pct = Number(event.target.value);
                  onUpdateTask(activeProject.id, selectedTask.id, {
                    progress: pct,
                    status: pct === 100 ? "done" : selectedTask.status === "done" ? "in-progress" : selectedTask.status,
                  });
                }}
                className={styles.rangeInput}
              />
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Track color</span>
              <div className={styles.swatchRow}>
                {TRACK_COLORS.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    className={`${styles.swatchChoice} ${getSwatchClass(swatch.id)} ${
                      selectedTask.color === swatch.id ? styles.swatchChoiceActive : ""
                    }`}
                    aria-label={`Change bar color to ${swatch.label}`}
                    aria-pressed={selectedTask.color === swatch.id}
                    onClick={() =>
                      onUpdateTask(activeProject.id, selectedTask.id, { color: swatch.id })
                    }
                  />
                ))}
              </div>
            </div>

            <p className={styles.inspectorNote}>{selectedTask.note}</p>

            <div className={styles.inspectorFooter}>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={() => onDeleteTask(activeProject.id, selectedTask.id)}
              >
                Remove task
              </button>
              <button
                type="button"
                className={styles.nudgeBtn}
                onClick={() => onSelectTask(null)}
              >
                Done
              </button>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Bottom Workspace Status Strip */}
      <div className={styles.appStatusBar}>
        <div className={styles.statusMetrics}>
          <span>
            <strong className={styles.statusMetricStrong}>{metrics.total}</strong> items
          </span>
          <span>
            <strong className={styles.statusMetricStrong}>{metrics.avgProgress}%</strong> complete
          </span>
          <span>
            Target release{" "}
            <strong className={styles.statusMetricStrong}>{activeProject.targetRelease}</strong>
          </span>
        </div>
        <div className={styles.statusBarActions}>
          {isDirty ? (
            <button type="button" className={styles.resetLinkBtn} onClick={onResetDemo}>
              <ResetIcon size={12} />
              <span>Reset sample data</span>
            </button>
          ) : (
            <span>Interactive preview · local session state</span>
          )}
        </div>
      </div>
    </div>
  );
}
