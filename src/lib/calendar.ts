export type Task = {
  id: string;
  title: string;
  start: string;
  duration: number;
  dependsOn: string | null;
  version: number;
};
export type Draft = Pick<Task, "title" | "start" | "duration" | "dependsOn">;
export type Project = { id: string; name: string };
export type Member = {
  team: string;
  name: string;
  role: "owner" | "editor" | "viewer";
};

const day = 86400000;
const instant = (date: string) => Date.parse(date + "T00:00:00Z");
export const difference = (start: string, end: string) =>
  (instant(end) - instant(start)) / day;
export const advance = (date: string, days: number) =>
  new Date(instant(date) + days * day).toISOString().slice(0, 10);
export const finish = (task: Draft) => advance(task.start, task.duration - 1);
export const formatDate = (date: string) =>
  new Date(instant(date)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const validId = (id: unknown): id is string =>
  typeof id === "string" &&
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id);

export function validDates(start: string, duration: number) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(start) &&
    start >= "1900-01-01" &&
    Number.isFinite(instant(start)) &&
    advance(start, 0) === start &&
    Number.isInteger(duration) &&
    duration >= 1 &&
    duration <= 3650 &&
    difference(start, "9999-12-31") >= duration - 1
  );
}

export function orderIssue(draft: Draft, tasks: Task[], id?: string) {
  if (draft.dependsOn) {
    const previous = tasks.find((task) => task.id === draft.dependsOn);
    if (!previous || previous.id === id)
      return "Choose a different predecessor from this project.";
    if (finish(previous) >= draft.start)
      return (
        "Start after " +
        previous.title +
        " finishes on " +
        finish(previous) +
        "."
      );
  }
  const next = tasks.find(
    (task) => task.dependsOn === id && task.start <= finish(draft),
  );
  return next
    ? "Finish before " + next.title + " starts on " + next.start + "."
    : "";
}

export function price(
  plan: { monthlyPrice: number; annualPrice: number },
  cycle: "monthly" | "annual",
  seats: number,
) {
  const unit = cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
  return {
    unit,
    monthly: unit * seats,
    savings: (plan.monthlyPrice - plan.annualPrice) * seats * 12,
  };
}
