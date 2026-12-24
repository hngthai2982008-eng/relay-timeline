import {
  expect,
  test,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
export const base = "http://127.0.0.1:4311";
export const headers = { Origin: base };
// Better Auth allows three password sign-ins per ten seconds per address.
// Pace the single browser worker so localhost keeps the normal rate limit.
let count = 0;
async function waitForSlot() {
  if ((count && count % 3 === 0) || (!count && test.info().workerIndex > 0))
    await new Promise((done) => setTimeout(done, 10500));
  count++;
}
export async function signIn(page: Page, id = "editor") {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(id + "@relay.example");
  await page.getByLabel("Password", { exact: true }).fill("RelayDemo!26");
  await waitForSlot();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(base + "/app");
}
export async function login(request: APIRequestContext, id: string) {
  await waitForSlot();
  const result = await request.post("/api/auth/sign-in/email", {
    headers,
    data: { email: id + "@relay.example", password: "RelayDemo!26" },
  });
  expect(
    result.status(),
    await result.text().then((text) => (result.ok() ? "" : text.slice(0, 200))),
  ).toBe(200);
}
export async function seed(request: APIRequestContext) {
  const { projects } = await (await request.get("/api/projects")).json();
  const project = projects.find(
    (p: { name: string }) => p.name === "Mobile checkout",
  );
  const path = "/api/projects/" + project.id;
  const { tasks } = await (await request.get(path)).json();
  return {
    path,
    project,
    task: tasks[2],
    taskPath: path + "/tasks/" + tasks[2].id,
  };
}
