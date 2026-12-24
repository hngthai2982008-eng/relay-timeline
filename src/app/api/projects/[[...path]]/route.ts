import { session } from "@/lib/auth";
import {
  changeTask,
  createProject,
  Issue,
  listProjects,
  readProject,
} from "@/lib/projects";

type Context = { params: Promise<{ path?: string[] }> };
async function handle(request: Request, context: Context) {
  const { method } = request;
  const { path = [] } = await context.params;
  const [project, resource, id] = path;
  try {
    const current = await session();
    if (!current) throw new Issue(401, "Sign in to continue.");
    const user = current.user.id;
    if (method !== "GET") {
      if (request.headers.get("origin") !== process.env.BETTER_AUTH_URL)
        throw new Issue(403, "Invalid origin.");
      if (!request.headers.get("content-type")?.startsWith("application/json"))
        throw new Issue(415, "Expected JSON.");
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new Issue(400, "Invalid request.");
      if (!path.length && method === "POST")
        return Response.json(
          await createProject(user, body.name, body.requestKey, body.attempt),
          {
            status: 201,
          },
        );
      if (
        resource === "tasks" &&
        ((path.length === 2 && method === "POST") ||
          (path.length === 3 && ["PATCH", "DELETE"].includes(method)))
      ) {
        return Response.json(
          await changeTask(user, project, id, body, method === "DELETE"),
          { status: id ? 200 : 201 },
        );
      }
    } else {
      if (!path.length) return Response.json(await listProjects(user));
      if (path.length === 1)
        return Response.json(await readProject(user, project));
      if (resource === "tasks" && path.length <= 3) {
        const { tasks } = await readProject(user, project);
        if (!id) return Response.json(tasks);
        const task = tasks.find((t) => t.id === id);
        if (task) return Response.json(task);
      }
    }
    throw new Issue(404, "Not found");
  } catch (error) {
    if (!(error instanceof Issue)) throw error;
    return Response.json(
      {
        error: error.message,
        latest: error.latest,
        tasks: error.tasks,
        highestAttempt: error.highestAttempt,
      },
      { status: error.status },
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
