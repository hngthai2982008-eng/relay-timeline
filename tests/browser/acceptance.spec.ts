import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { base, headers, login, seed, signIn } from "./flows";
import { writeFileSync } from "node:fs";

test("editor creates, shifts, reloads and resets only the sample", async ({
  page,
}) => {
  await signIn(page);
  await page.getByLabel("Project name").fill("May launch");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText(/No tasks yet/)).toBeVisible();
  const projectUrl = page.url();
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Task title").fill("Review");
  await page.getByLabel("Start date").fill("2026-05-16");
  await page.getByLabel("Duration (days)").fill("4");
  await page.getByRole("button", { name: "Save task" }).click();
  const bar = page.getByRole("button", { name: /^Review,/ });
  await expect(bar).toHaveAccessibleName("Review, 2026-05-16, 4 days");
  async function tabToBar() {
    for (let i = 0; i < 14; i++) {
      if (await bar.evaluate((element) => element === document.activeElement))
        break;
      await page.keyboard.press("Tab");
    }
    await expect(bar).toBeFocused();
  }
  await tabToBar();
  for (const day of [17, 18]) {
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("status")).toContainText("2026-05-" + day);
    await expect(bar).toBeFocused();
  }
  await page.reload();
  await expect(bar).toHaveAccessibleName("Review, 2026-05-18, 4 days");
  await page.goto("/");
  await page
    .getByRole("button", { name: /^Tokenized card vault API 75% complete,/ })
    .first()
    .click();
  await page.getByText("Move +2d", { exact: true }).click();
  await expect(
    page
      .getByRole("button", {
        name: /^Tokenized card vault API 75% complete, May 18/,
      })
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset sample data" }).click();
  await expect(
    page
      .getByRole("button", {
        name: /^Tokenized card vault API 75% complete, May 16/,
      })
      .first(),
  ).toBeVisible();
  await page.goto(projectUrl);
  await expect(bar).toHaveAccessibleName("Review, 2026-05-18, 4 days");
  await tabToBar();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(bar).toHaveAccessibleName("Review, 2026-05-18, 5 days");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(bar).toHaveAccessibleName("Review, 2026-05-18, 4 days");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(base + "/sign-in");
  await page.goto(projectUrl);
  await expect(page).toHaveURL(base + "/sign-in");
  expect((await page.request.get("/api/projects")).status()).toBe(401);
});

test("viewer has no UI or HTTP write path", async ({ page }) => {
  await signIn(page, "viewer");
  await expect(
    page.getByRole("button", { name: "Create project" }),
  ).toHaveCount(0);
  const { path, task, taskPath } = await seed(page.request);
  await page.getByRole("link", { name: /Mobile checkout/ }).click();
  await expect(page.getByText(/View only/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Add task|Edit |Delete task|Save task/ }),
  ).toHaveCount(0);
  await expect(page.locator(".bar").first()).toBeDisabled();
  await expect(page.locator("[data-resize]")).toHaveCount(0);
  const denied = [
    page.request.post("/api/projects", { headers, data: { name: "Denied" } }),
    page.request.post(path + "/tasks", { headers, data: task }),
    page.request.patch(taskPath, {
      headers,
      data: { ...task, title: "Denied" },
    }),
    page.request.patch(taskPath, {
      headers,
      data: { ...task, start: "2026-06-01" },
    }),
    page.request.delete(taskPath, { headers, data: { version: task.version } }),
  ];
  for (const res of await Promise.all(denied)) expect(res.status()).toBe(403);
  expect(await (await page.request.get(taskPath)).json()).toEqual(task);
});

test("second team sees neither the project nor its tasks", async ({
  page,
  request,
}) => {
  await login(request, "editor");
  const { project, path, taskPath, task } = await seed(request);
  await signIn(page, "north");
  await expect(page.getByText(/No projects yet/)).toBeVisible();
  const result = await page.goto("/app/projects/" + project.id);
  expect(result?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(task.title);
  for (const route of [path, path + "/tasks", taskPath]) {
    const response = await page.request.get(route);
    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
  }
  expect(
    (await page.request.patch(taskPath, { headers, data: task })).status(),
  ).toBe(404);
});

test("two independent editor sessions save the same version, one winner", async ({
  request,
  page,
}) => {
  await login(request, "editor");
  await login(page.request, "editor");
  const { task, taskPath } = await seed(request);
  const responses = await Promise.all(
    [request, page.request].map((client, i) =>
      client.patch(taskPath, {
        headers,
        data: { version: task.version, title: "Release " + i },
      }),
    ),
  );
  expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
  const winner = await responses.find((r) => r.ok())!.json();
  expect(winner.version).toBe(task.version + 1);
  expect(
    (await responses.find((r) => r.status() === 409)!.json()).latest,
  ).toEqual(winner);
  expect(await (await request.get(taskPath)).json()).toEqual(winner);
});

test("conflict retains typed text and offers the latest values", async ({
  page,
  request,
}) => {
  await login(request, "owner");
  await signIn(page);
  const { task, taskPath, project } = await seed(request);
  await page.goto("/app/projects/" + project.id);
  await page
    .getByRole("button", { name: "Edit " + task.title, exact: true })
    .click();
  await page.getByLabel("Task title").fill("Unsaved draft");
  expect(
    (
      await request.patch(taskPath, {
        headers,
        data: { version: task.version, title: "New QA" },
      })
    ).status(),
  ).toBe(200);
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Latest saved version")).toBeVisible();
  await expect(page.getByLabel("Task title")).toHaveValue("Unsaved draft");
  await page.getByRole("button", { name: "Load latest" }).click();
  await expect(page.getByLabel("Task title")).toHaveValue("New QA");
});

test("pointer move and resize use calendar days", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: /Mobile checkout/ }).click();
  const bar = page.getByRole("button", { name: /^Wallet states,/ });
  await expect(bar).toBeVisible();
  for (const resize of [false, true]) {
    const bounds = (await bar.boundingBox())!;
    const x = bounds.x + (resize ? bounds.width - 6 : 20);
    const y = bounds.y + 12;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + bounds.width / 5, y, { steps: 5 });
    await page.mouse.up();
    await expect(bar).toHaveAccessibleName(
      "Wallet states, 2026-05-17, " + (resize ? 6 : 5) + " days",
    );
  }
});

for (const width of [360, 390, 768, 1440])
  test("layout, contrast and reduced motion " + width, async ({ page }) => {
    test.setTimeout(150000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await login(page.request, "editor");
    const { project } = await seed(page.request);
    const problems: string[] = [];
    for (const route of [
      "/",
      "/sign-in",
      "/app",
      "/app/projects/" + project.id,
    ]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.evaluate(() => document.fonts.ready);
      for (const theme of ["light", "dark"]) {
        await page.getByLabel("Color theme").selectOption(theme);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              );
            }),
        );
        if (route !== "/")
          await expect(page.locator(".wordmark")).toHaveCSS(
            "color",
            theme === "dark" ? "rgb(246, 244, 238)" : "rgb(17, 18, 20)",
          );
        const metrics = await page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          transitionsOff:
            getComputedStyle(document.querySelector(".theme")!)
              .transitionDuration === "0s",
          fits: [
            ...document.querySelectorAll(
              ".workspace, .workspace .wrap, .workspace .sheet",
            ),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        }));
        expect(metrics).toEqual({
          width,
          reduced: true,
          transitionsOff: true,
          fits: true,
        });
        const result = await new AxeBuilder({ page }).analyze();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        if (result.violations.length)
          writeFileSync(
            ".private/axe-" +
              width +
              "-" +
              theme +
              "-" +
              route.split("/")[1] +
              ".json",
            JSON.stringify(result.violations),
          );
        for (const v of result.violations.filter((v) =>
          ["serious", "critical"].includes(v.impact || ""),
        )) {
          problems.push(
            route +
              " " +
              theme +
              " " +
              v.id +
              " " +
              v.nodes.length +
              " " +
              v.nodes
                .slice(0, 5)
                .map((n) => n.target + " " + n.failureSummary)
                .join(" / "),
          );
        }
      }
    }
    expect([...errors, ...problems]).toEqual([]);
  });
