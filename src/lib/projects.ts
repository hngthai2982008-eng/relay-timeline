import { services } from "./auth";
import {
  orderIssue,
  validDates,
  validId,
  type Draft,
  type Member,
  type Project,
  type Task,
} from "./calendar";
import type { PoolClient } from "pg";

export class Issue extends Error {
  constructor(
    public status: number,
    message: string,
    public latest?: Task | Project,
    public tasks?: Task[],
    public highestAttempt?: number,
  ) {
    super(message);
  }
}
const missing = () => new Issue(404, "Not found");
const fields =
  'id,title,start_date::text as start,duration,depends_on as "dependsOn",version';

async function transaction<T>(
  user: string,
  write: boolean,
  run: (c: PoolClient, member: Member) => Promise<T>,
) {
  const c = await services().pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('relay.user_id',$1,true)", [user]);
    const {
      rows: [member],
    } = await c.query<Member>(
      "select team_id as team, name, role from memberships m join teams t on t.id=m.team_id where m.user_id=$1",
      [user],
    );
    if (!member) throw missing();
    if (write && !["owner", "editor"].includes(member.role))
      throw new Issue(403, "Only editors and owners can make changes.");
    const result = await run(c, member);
    await c.query("commit");
    return result;
  } catch (error) {
    await c.query("rollback");
    throw error;
  } finally {
    c.release();
  }
}

export function listProjects(user: string) {
  return transaction(user, false, async (c, member) => {
    const { rows: projects } = await c.query<Project & { count: number }>(
      "select p.id,p.name,count(t.id)::int as count from projects p left join tasks t on t.project_id=p.id where p.team_id=$1 group by p.id order by p.created_at desc",
      [member.team],
    );
    return { member, projects };
  });
}

// A project creation has no parent. A task creation is bound to its project.
// The unique insert waits for any in-flight attempt to commit or roll back.
async function creation(
  c: PoolClient,
  member: Member,
  user: string,
  key: unknown,
  sequence: unknown,
  parent: string | null,
) {
  if (key === undefined) return; // Existing API callers can still send a one-off POST.
  if (!validId(key)) throw new Issue(400, "Invalid creation request key.");
  if (
    typeof sequence !== "number" ||
    !Number.isInteger(sequence) ||
    sequence < 1 ||
    sequence > 2147483647
  )
    throw new Issue(
      400,
      "A creation request key requires an integer attempt from 1 to 2147483647.",
    );
  const scope = [member.team, user, key];
  await c.query(
    "insert into creation_requests(team_id,user_id,request_key,project_id) values($1,$2,$3,$4) on conflict do nothing",
    [...scope, parent],
  );
  const {
    rows: [row],
  } = await c.query<{
    project_id: string | null;
    record_id: string | null;
    saved_version: number | null;
    highest_attempt: number;
  }>(
    "select project_id,record_id,saved_version,highest_attempt from creation_requests where team_id=$1 and user_id=$2 and request_key=$3 for update",
    scope,
  );
  if (!row || row.project_id !== parent)
    throw new Issue(400, "Use a different request key for this form.");
  return {
    id: row.record_id,
    version: row.saved_version,
    highestAttempt: row.highest_attempt,
    replay: sequence <= row.highest_attempt,
    async remember(id: string, version?: number) {
      await c.query(
        "update creation_requests set record_id=$4,saved_version=$5,highest_attempt=$6 where team_id=$1 and user_id=$2 and request_key=$3",
        [...scope, id, version ?? null, sequence],
      );
    },
  };
}

function rejectNull(value: unknown) {
  if (typeof value === "string" && value.includes("\0"))
    throw new Issue(400, "Remove the null character from the name or title.");
}

export function createProject(
  user: string,
  name: unknown,
  key?: unknown,
  sequence?: unknown,
) {
  return transaction(user, true, async (c, member) => {
    rejectNull(name);
    if (typeof name !== "string" || !name.trim() || name.trim().length > 80)
      throw new Issue(400, "Enter a project name of 1–80 characters.");
    const attempt = await creation(c, member, user, key, sequence, null);
    if (attempt?.replay && attempt.id) {
      const { project, tasks } = await timeline(c, member.team, attempt.id);
      if (project.name === name.trim()) return project;
      throw new Issue(
        409,
        "A different project name was already saved for this submission.",
        project,
        tasks,
      );
    }
    const {
      rows: [project],
    } = attempt?.id
      ? await c.query<Project>(
          "update projects set name=$2 where team_id=$1 and id=$3 returning id,name",
          [member.team, name.trim(), attempt.id],
        )
      : await c.query<Project>(
          "insert into projects(team_id,name) values($1,$2) returning id,name",
          [member.team, name.trim()],
        );
    if (!project) throw missing();
    await attempt?.remember(project.id);
    return project;
  });
}

async function timeline(c: PoolClient, team: string, id: string, lock = false) {
  if (!validId(id)) throw missing();
  // Serialize dependency validation within this project only.
  const {
    rows: [project],
  } = await c.query<Project>(
    "select id,name from projects where team_id=$1 and id=$2" +
      (lock ? " for update" : ""),
    [team, id],
  );
  if (!project) throw missing();
  const { rows: tasks } = await c.query<Task>(
    "select " +
      fields +
      " from tasks where team_id=$1 and project_id=$2 order by start_date,id",
    [team, id],
  );
  return { project, tasks };
}

export function readProject(user: string, id: string) {
  return transaction(user, false, async (c, member) => ({
    member,
    ...(await timeline(c, member.team, id)),
  }));
}

function validate(data: Partial<Task>): Draft {
  rejectNull(data.title);
  if (
    typeof data.title !== "string" ||
    !data.title.trim() ||
    data.title.trim().length > 100
  )
    throw new Issue(400, "Enter a title of 1–100 characters.");
  if (
    typeof data.start !== "string" ||
    typeof data.duration !== "number" ||
    !validDates(data.start, data.duration)
  ) {
    throw new Issue(400, "Choose a valid date and a duration of 1–3650 days.");
  }
  if (data.dependsOn != null && !validId(data.dependsOn))
    throw new Issue(400, "Invalid predecessor.");
  return {
    title: data.title.trim(),
    start: data.start,
    duration: data.duration,
    dependsOn: data.dependsOn ?? null,
  };
}

export function changeTask(
  user: string,
  project: string,
  id: string | undefined,
  input: Partial<Task> & { requestKey?: unknown; attempt?: unknown },
  remove = false,
) {
  return transaction(user, true, async (c, member) => {
    const { tasks } = await timeline(c, member.team, project, true);
    const attempt = id
      ? undefined
      : await creation(
          c,
          member,
          user,
          input.requestKey,
          input.attempt,
          project,
        );
    const target = id ?? attempt?.id ?? undefined;
    const before = tasks.find((task) => task.id === target);
    if (target && !before)
      throw new Issue(
        404,
        "This task was deleted. Your draft is still available to copy.",
        undefined,
        tasks,
      );
    if (
      before &&
      !attempt?.replay &&
      before.version !== (attempt?.version ?? input.version)
    )
      throw new Issue(
        409,
        "Another editor saved changes. Review the latest version.",
        before,
        tasks,
        attempt?.highestAttempt,
      );
    if (remove) {
      if (!before) throw missing();
      if (tasks.some((task) => task.dependsOn === id))
        throw new Issue(
          400,
          "Remove this task’s dependencies before deleting it.",
        );
      await c.query(
        "delete from tasks where team_id=$1 and project_id=$2 and id=$3 and version=$4",
        [member.team, project, id, input.version],
      );
      return { deleted: id };
    }
    const draft = validate({ ...before, ...input });
    if (
      attempt &&
      before &&
      draft.title === before.title &&
      draft.start === before.start &&
      draft.duration === before.duration &&
      draft.dependsOn === before.dependsOn
    ) {
      // An unchanged newer submission still supersedes delayed drafts.
      if (!attempt.replay) await attempt.remember(before.id, before.version);
      return before;
    }
    if (attempt?.replay && before)
      throw new Issue(
        409,
        "A different task was already saved for this submission.",
        before,
        tasks,
        attempt.highestAttempt,
      );
    const issue = orderIssue(draft, tasks, target);
    if (issue) throw new Issue(400, issue);
    const args = [
      member.team,
      project,
      draft.title,
      draft.start,
      draft.duration,
      draft.dependsOn,
    ];
    const {
      rows: [task],
    } = before
      ? await c.query<Task>(
          "update tasks set title=$3,start_date=$4,duration=$5,depends_on=$6,version=version+1 where team_id=$1 and project_id=$2 and id=$7 and version=$8 returning " +
            fields,
          [...args, target, before.version],
        )
      : await c.query<Task>(
          "insert into tasks(team_id,project_id,title,start_date,duration,depends_on) values($1,$2,$3,$4,$5,$6) returning " +
            fields,
          args,
        );
    if (!task) throw missing();
    await attempt?.remember(task.id, task.version);
    return task;
  });
}
