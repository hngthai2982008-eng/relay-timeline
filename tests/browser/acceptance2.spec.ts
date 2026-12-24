import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { login, headers } from "./flows";
import { randomUUID } from "node:crypto";

test.describe("Revision", () => {
  const start = "2027-02-09";
  const initial = { title: "Review", start, duration: 1, dependsOn: null };
  async function create(client: APIRequestContext, path: string, data: object) {
    const res = await client.post(path, { headers, data });
    expect(res.status()).toBe(201);
    return res.json();
  }
  async function board(page: Page, name: string) {
    await login(page.request, "editor");
    const { id } = await create(page.request, "/api/projects", { name });
    const path = "/api/projects/" + id + "/tasks";
    const task = await create(page.request, path, initial);
    return { path, task, route: "/app/projects/" + id };
  }
  const button = (page: Page, name: string) =>
    page.getByRole("button", { name, exact: true });
  const read = async (page: Page, path: string) =>
    (await page.request.get(path)).json();

  async function checkAlertSpacing(page: Page) {
    const alert = page.locator("main [role=alert]");
    await expect(alert).toBeVisible();
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      const gap = await alert.evaluate(
        (e) =>
          document.querySelector(".schedule")!.getBoundingClientRect().top -
          e.getBoundingClientRect().bottom,
      );
      expect
        .soft(gap, "Gap below alert at " + width)
        .toBeGreaterThanOrEqual(12);
    }
  }

  test("lost creation responses reuse one record even after draft edits", async ({
    page,
  }) => {
    await login(page.request, "editor");
    await page.goto("/app");
    const submissions: { requestKey: string; attempt: number }[] = [];
    page.on("request", (r) => {
      if (
        r.method() === "POST" &&
        new URL(r.url()).pathname.startsWith("/api/projects")
      )
        submissions.push(r.postDataJSON());
    });
    async function lose(path: string) {
      const result = Promise.withResolvers<string>();
      await page.route(
        "**" + path,
        async (route) => {
          const response = await route.fetch();
          expect(response.status()).toBe(201);
          result.resolve((await response.json()).id);
          await route.abort("connectionreset");
        },
        { times: 1 },
      );
      return result;
    }
    const project = await lose("/api/projects");
    await page.getByLabel("Project name").fill("Retry original");
    await button(page, "Create project").click();
    await expect(page.locator("main [role=alert]")).toContainText("Network");
    await page.getByLabel("Project name").fill("Retry saved");
    await button(page, "Create project").click();
    await expect(page.getByText(/No tasks yet/)).toBeVisible();
    const projects = (await read(page, "/api/projects")).projects.filter(
      (p: { name: string }) => p.name.startsWith("Retry "),
    );
    expect
      .soft(projects)
      .toEqual([{ id: await project.promise, name: "Retry saved", count: 0 }]);
    const path =
      new URL(page.url()).pathname.replace("/app/", "/api/") + "/tasks";
    await button(page, "Add task").click();
    await page.getByLabel("Task title").fill("Draft");
    await page.getByLabel("Start date").fill(start);
    const task = await lose(path);
    await button(page, "Save task").click();
    await expect(page.locator("main [role=alert]")).toContainText("Network");
    expect
      .soft(
        await page
          .locator("main [role=alert]")
          .evaluate((e) => e === document.activeElement),
      )
      .toBe(true);
    await page.getByLabel("Task title").fill("Saved");
    await button(page, "Save task").click();
    await expect(page.locator(".bar")).toBeVisible();
    expect
      .soft(
        await page
          .locator(".bar")
          .evaluate((e) => e === document.activeElement),
      )
      .toBe(true);
    expect.soft(submissions.map((r) => r.attempt)).toEqual([1, 2, 1, 2]);
    expect(submissions[1].requestKey).toBe(submissions[0].requestKey);
    expect(submissions[3].requestKey).toBe(submissions[2].requestKey);
    expect(submissions[2].requestKey).not.toBe(submissions[0].requestKey);
    for (const [url, body] of [
      ["/api/projects", submissions[0]],
      [path, submissions[2]],
    ] as const) {
      const late = await page.request.post(url, { headers, data: body });
      expect.soft(late.status()).toBe(409);
    }
    await page.reload();
    await expect
      .soft(page.locator("h1"))
      .toHaveText("Retry saved", { timeout: 1000 });
    expect
      .soft(await read(page, path))
      .toEqual([
        expect.objectContaining({ id: await task.promise, title: "Saved" }),
      ]);
  });

  for (const { scenario, skipSecond, unchanged } of [
    { scenario: "on the next submit" },
    { scenario: "after an undelivered retry", skipSecond: true },
    { scenario: "with unchanged fields", unchanged: true },
  ])
    test(
      "keep draft after a lost creation response " + scenario,
      async ({ page, request }) => {
        const originalTitle = unchanged ? "Mine" : "Review";
        const newTitle = unchanged ? "Colleague" : "Final review";
        const expectedDuration = unchanged ? 3 : 1;
        await login(page.request, "editor");
        await login(request, "owner");
        const project = await create(page.request, "/api/projects", {
          name: "Draft review " + scenario,
        });
        const path = "/api/projects/" + project.id + "/tasks";
        const brief = await create(request, path, {
          ...initial,
          title: "Brief",
        });
        await page.goto("/app/projects/" + project.id);
        await button(page, "Add task").click();
        const title = page.getByLabel("Task title");
        const duration = page.getByLabel("Duration (days)");
        const predecessor = page.getByLabel("Starts after");
        const save = button(page, "Save task");
        await title.fill(originalTitle);
        await page.getByLabel("Start date").fill("2027-02-10");
        await duration.fill(unchanged ? "3" : "2");
        if (!unchanged) await predecessor.selectOption(brief.id);

        // Commit attempt 1 but drop its response before the form sees it.
        await page.route(
          "**" + path,
          async (route) => {
            expect((await route.fetch()).status()).toBe(201);
            await route.abort("connectionreset");
          },
          { times: 1 },
        );
        await save.click();
        const alert = page.locator("main [role=alert]");
        await expect(alert).toContainText("Network");
        const [, saved] = await read(page, path);
        expect(saved).toMatchObject({
          title: originalTitle,
          duration: unchanged ? 3 : 2,
          dependsOn: unchanged ? null : brief.id,
          version: 1,
        });
        const url = path + "/" + saved.id;
        const rename = await request.patch(url, {
          headers,
          data: { version: 1, title: newTitle },
        });
        expect(rename.status()).toBe(200);
        if (!unchanged) {
          await duration.fill("1");
          await predecessor.selectOption("");
        }
        if (skipSecond) {
          // The last sent draft differs from both the saved and current ones.
          await title.fill("Undelivered title");
          await page.route("**" + path, (route) => route.abort(), { times: 1 });
          const failed = page.waitForEvent("requestfailed", (r) =>
            r.url().endsWith(path),
          );
          await save.click();
          expect((await failed).postDataJSON().attempt).toBe(2);
          await expect(alert).toContainText("Network");
          await title.fill(originalTitle);
        }
        const response = page.waitForResponse((r) => r.url().endsWith(path));
        await save.click();
        const conflict = await response;
        expect(conflict.status()).toBe(409);
        expect(conflict.request().postDataJSON().attempt).toBe(
          skipSecond ? 3 : 2,
        );
        expect.soft((await conflict.json()).highestAttempt).toBe(1);
        await button(page, "Keep my draft for review").click();
        await expect(title).toBeFocused();
        expect.soft(await title.inputValue()).toBe(newTitle);
        expect.soft(await duration.inputValue()).toBe(String(expectedDuration));
        expect.soft(await predecessor.inputValue()).toBe("");
        expect((await read(page, url)).version).toBe(2);
        await save.click();
        await expect(page.getByRole("status")).toContainText("saved");
        await page.reload();
        await expect(page.locator(".bar")).toHaveCount(2);
        expect(await read(page, url)).toMatchObject({
          title: newTitle,
          duration: expectedDuration,
          dependsOn: null,
          version: 3,
        });
      },
    );

  test("attempt order protects projects and tasks even when the second arrives first", async ({
    page,
  }) => {
    await login(page.request, "editor");
    for (const kind of ["project", "task"]) {
      for (const order of [
        [1, 2, 1],
        [2, 1],
      ]) {
        const isTask = kind === "task";
        const requestKey = randomUUID();
        const label = kind + " " + order.join("-");
        const parent = isTask
          ? await create(page.request, "/api/projects", {
              name: "Board " + label,
            })
          : null;
        const path = parent
          ? "/api/projects/" + parent.id + "/tasks"
          : "/api/projects";
        const old = isTask
          ? { title: "Earlier", start: "2027-02-10", duration: 2 }
          : { name: label + " old" };
        const revised = isTask
          ? { title: "Approved", start: "2027-02-12", duration: 4 }
          : { name: label + " saved" };
        const send = (attempt: number, content: object) =>
          page.request.post(path, {
            headers,
            data: { ...content, requestKey, attempt },
          });
        await test.step(label, async () => {
          const first =
            order[0] === 1
              ? await create(page.request, path, {
                  ...old,
                  requestKey,
                  attempt: 1,
                })
              : null;
          const saved = await create(page.request, path, {
            ...revised,
            requestKey,
            attempt: 2,
          });
          if (first) expect.soft(saved.id).toBe(first.id);
          expect.soft(saved).toMatchObject(revised);
          if (isTask) expect.soft(saved.version).toBe(first ? 2 : 1);
          const taskList = isTask ? [saved] : [];
          for (const number of [1, 2]) {
            const late = await send(number, old);
            expect.soft(late.status(), label).toBe(409);
            expect
              .soft(await late.json(), label)
              .toMatchObject({ latest: saved, tasks: taskList });
            const stored = await read(page, path + "/" + saved.id);
            expect.soft(isTask ? stored : stored.project, label).toEqual(saved);
            const same = await send(number, revised);
            expect.soft(same.status()).toBe(201);
            expect.soft(await same.json()).toEqual(saved);
          }
          // Even a higher submission with unchanged contents advances the counter.
          expect.soft(await (await send(4, revised)).json()).toEqual(saved);
          expect.soft((await send(3, old)).status()).toBe(409);
          const final = await read(page, path);
          const matches = isTask
            ? final
            : final.projects.filter((p: { name: string }) =>
                p.name.startsWith(label),
              );
          expect.soft(matches, label).toHaveLength(1);
          expect.soft(matches[0], label).toMatchObject(saved);
        });
      }
    }
  });

  test("keyed creation requires a positive integer attempt", async ({
    page,
  }) => {
    await login(page.request, "editor");
    const project = await create(page.request, "/api/projects", {
      name: "Attempt validation",
    });
    for (const path of [
      "/api/projects",
      "/api/projects/" + project.id + "/tasks",
    ]) {
      const requestKey = randomUUID();
      const data =
        path === "/api/projects" ? { name: "Invalid attempt" } : initial;
      for (const attempt of [
        undefined,
        null,
        0,
        -1,
        1.2,
        "2",
        true,
        2147483648,
      ]) {
        const res = await page.request.post(path, {
          headers,
          data: { ...data, attempt, requestKey },
        });
        expect.soft(res.status()).toBe(400);
      }
      const valid = await create(page.request, path, {
        ...data,
        attempt: 1,
        requestKey,
      });
      expect(valid).toMatchObject(data);
    }
  });

  test("creation keys serialize and stay private to each user and team", async ({
    page,
    request,
    browser,
  }) => {
    const team = await browser.newContext();
    try {
      await login(page.request, "editor");
      await login(request, "owner");
      await login(team.request, "north");
      const data = { name: "Single", requestKey: randomUUID(), attempt: 1 };
      const pair = await Promise.all(
        [1, 2].map(() => create(request, "/api/projects", data)),
      );
      expect.soft(pair[1]).toEqual(pair[0]);
      for (const client of [page.request, team.request]) {
        const own = await create(client, "/api/projects", {
          ...data,
          name: "Separate",
        });
        expect(own.id).not.toBe(pair[0].id);
        expect(own.name).toBe("Separate");
      }
      const path = "/api/projects/" + pair[0].id;
      expect((await read(page, path)).project.name).toBe("Single");
      const taskInput = { ...initial, requestKey: randomUUID(), attempt: 1 };
      const make = (c: APIRequestContext) =>
        create(c, path + "/tasks", taskInput);
      const [a, b] = await Promise.all([make(request), make(request)]);
      expect.soft(b).toEqual(a);
      expect((await make(page.request)).id).not.toBe(a.id);
      expect(
        (
          await team.request.post(path + "/tasks", { headers, data: taskInput })
        ).status(),
      ).toBe(404);
      expect.soft((await read(page, path)).tasks).toHaveLength(2);
      const change = await page.request.patch(path + "/tasks/" + a.id, {
        headers,
        data: { title: "Newer edit", version: a.version },
      });
      expect(change.status()).toBe(200);
      const retry = () =>
        request.post(path + "/tasks", { headers, data: taskInput });
      expect((await retry()).status()).toBe(409);
      const current = await read(page, path + "/tasks/" + a.id);
      expect(current.title).toBe("Newer edit");
      expect(
        (
          await request.delete(path + "/tasks/" + a.id, {
            headers,
            data: { version: current.version },
          })
        ).status(),
      ).toBe(200);
      expect((await retry()).status()).toBe(404);
      expect((await read(page, path)).tasks).toHaveLength(1);
    } finally {
      await team.close();
    }
  });

  for (const keep of [false, true])
    test(
      "new predecessor, conflict focus and " +
        (keep ? "keep draft" : "load latest"),
      async ({ page, request }) => {
        const { route, task, path } = await board(page, "Conflict " + keep);
        await login(request, "owner");
        await page.goto(route);
        await button(page, "Edit Review").click();
        await page.getByLabel("Task title").fill("Renamed");
        const dep = await create(request, path, {
          ...initial,
          title: "Preparation",
          start: "2027-02-02",
        });
        const saved = await request.patch(path + "/" + task.id, {
          headers,
          data: { version: 1, dependsOn: dep.id, duration: 2 },
        });
        expect(saved.status()).toBe(200);
        await button(page, "Save task").click();
        const load = button(page, "Load latest");
        await load.waitFor();
        if (keep) await checkAlertSpacing(page);
        expect
          .soft(await page.locator(".conflict").innerText())
          .toMatch(/starts after Preparation/i);
        expect
          .soft(await page.locator(".conflict").innerText())
          .toContain("Preparation");
        expect
          .soft(await load.evaluate((e) => e === document.activeElement))
          .toBe(true);
        await (keep ? button(page, "Keep my draft for review") : load).click();
        expect
          .soft(await page.getByLabel("Starts after").inputValue())
          .toBe(dep.id);
        expect
          .soft(await page.getByLabel("Duration (days)").inputValue())
          .toBe("2");
        expect.soft(await page.locator(".bar").count()).toBe(2);
        await expect(page.getByLabel("Task title")).toHaveValue(
          keep ? "Renamed" : "Review",
        );
        if (!keep) await page.getByLabel("Task title").fill("Renamed");
        await button(page, "Save task").click();
        await expect(page.getByRole("status")).toContainText("Renamed");
        await page.reload();
        expect
          .soft(await read(page, path + "/" + task.id))
          .toMatchObject({ title: "Renamed", dependsOn: dep.id, duration: 2 });
      },
    );

  test("remote deletion keeps the draft and removes the stale bar", async ({
    page,
    request,
  }) => {
    const { route, task, path } = await board(page, "Removed");
    await login(request, "owner");
    await page.goto(route);
    await button(page, "Edit Review").click();
    await page.getByLabel("Task title").fill("Still typed");
    expect(
      (
        await request.delete(path + "/" + task.id, {
          headers,
          data: { version: 1 },
        })
      ).ok(),
    ).toBe(true);
    await button(page, "Save task").click();
    await page.locator("main [role=alert]").waitFor();
    expect
      .soft(await page.locator("main [role=alert]").innerText())
      .toMatch(/removed|deleted/i);
    await expect(page.getByLabel("Task title")).toHaveValue("Still typed");
    await button(page, "Cancel").click();
    expect.soft(await page.locator(".bar").count()).toBe(0);
  });

  test("compact drag, one-day name, ruler and rapid keys", async ({ page }) => {
    const { route, path, task } = await board(page, "Narrow");
    await page.setViewportSize({ width: 360, height: 850 });
    await create(page.request, path, {
      ...initial,
      title: "Week",
      start: "2027-02-03",
      duration: 7,
    });
    await page.goto(route);
    const bar = page.locator(".bar").filter({ hasText: "Review" });
    await bar.waitFor();
    expect.soft(await bar.getAttribute("aria-label")).toMatch(/1 day$/);
    const bounds = (await bar.boundingBox())!;
    const unit = await bar.evaluate(
      (e) => e.parentElement!.getBoundingClientRect().width / 21,
    );
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + 15;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 2 * unit, y, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByRole("status")).toContainText("saved");
    const saved = await read(page, path + "/" + task.id);
    expect.soft(saved).toMatchObject({ start: "2027-02-11", duration: 1 });
    const hold = Promise.withResolvers<void>();
    await page.route(
      "**" + path + "/" + task.id,
      async (r) => {
        await hold.promise;
        await r.continue();
      },
      { times: 1 },
    );
    await bar.focus();
    const one = page.waitForRequest((r) => r.method() === "PATCH");
    await page.keyboard.press("ArrowRight");
    await one;
    await page.keyboard.press("ArrowRight");
    hold.resolve();
    await expect.soft
      .poll(async () => (await read(page, path + "/" + task.id)).version, {
        timeout: 2500,
      })
      .toBe(saved.version + 2);
    expect
      .soft((await read(page, path + "/" + task.id)).start)
      .toBe("2027-02-13");
    await expect(bar).toHaveAccessibleName("Review, 2027-02-13, 1 day");
    await bar.scrollIntoViewIfNeeded();
    // Exercise the center and right grip with emulated touch input.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    try {
      for (const resize of [false, true]) {
        const b = (await bar.boundingBox())!;
        const from = b.x + (resize ? b.width - 5 : b.width / 2);
        const touch = (
          type: "touchStart" | "touchMove" | "touchEnd",
          x: number,
        ) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x, y: b.y + 16 }],
          });
        await touch("touchStart", from);
        await touch("touchMove", from + unit * 2);
        await touch("touchEnd", from + unit * 2);
        await expect(bar).toHaveAccessibleName(
          "Review, 2027-02-15, " + (resize ? "3 days" : "1 day"),
        );
      }
    } finally {
      await cdp.detach();
    }
    await create(page.request, path, {
      ...initial,
      title: "Far",
      start: "2028-02-09",
    });
    await page.reload();
    await expect(bar).toHaveAccessibleName("Review, 2027-02-15, 3 days");
    const edge = await page
      .locator(".bar")
      .last()
      .evaluate(
        (e) =>
          e.getBoundingClientRect().right -
          e.parentElement!.getBoundingClientRect().right,
      );
    expect.soft(edge).toBeLessThanOrEqual(0.5);
    const max = await create(page.request, "/api/projects", {
      name: "Last day",
    });
    await create(page.request, "/api/projects/" + max.id + "/tasks", {
      ...initial,
      start: "9999-12-31",
    });
    await page.goto("/app/projects/" + max.id);
    expect
      .soft(await page.locator(".ruler span").allTextContents())
      .toEqual(["31 Dec"]);
    await page.locator(".bar").press("ArrowRight");
    await expect(page.locator(".editor")).toHaveCount(0);
    await checkAlertSpacing(page);
  });

  test("pending project navigation is announced", async ({ page }) => {
    await login(page.request, "editor");
    const pause = Promise.withResolvers<void>();
    await page.route("**/app/projects/**", async (r) => {
      await pause.promise;
      await r.continue();
    });
    await page.goto("/app");
    await page.getByRole("link", { name: /Mobile checkout/ }).click();
    try {
      await expect
        .soft(page.getByRole("status"))
        .toContainText(/Opening/, { timeout: 1500 });
    } finally {
      pause.resolve();
    }
    await expect(page.locator(".schedule")).toBeVisible();
  });

  test("reject NULs and prevent API caching and page framing", async ({
    page,
  }) => {
    const { route, path } = await board(page, "Headers");
    for (const [url, data] of [
      ["/api/projects", { name: "A\u0000B" }],
      [path, { ...initial, title: "A\u0000B" }],
    ] as const) {
      const res = await page.request.post(url, { headers, data });
      expect.soft(res.status()).toBe(400);
      expect.soft(await res.text()).toMatch(/null character|NUL byte/i);
    }
    for (const url of [
      "/api/projects",
      path,
      "/api/auth/get-session",
      "/api/projects/missing",
    ])
      expect
        .soft((await page.request.get(url)).headers()["cache-control"])
        .toContain("no-store");
    for (const url of ["/", "/app", "/sign-in", route]) {
      const h = (await page.request.get(url)).headers();
      expect.soft(h).toMatchObject({
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "x-frame-options": "DENY",
      });
    }
  });

  test("unassigned account has a plain page and no API workspace", async ({
    page,
  }) => {
    await login(page.request, "unassigned");
    const res = await page.goto("/app");
    expect.soft(res?.status()).toBe(200);
    expect
      .soft(await page.locator("main").innerText())
      .toMatch(/sign out.*demo account/i);
    expect.soft(await page.locator("body").innerText()).toMatch(/no team/i);
    expect((await page.request.get("/api/projects")).status()).toBe(404);
  });

  test("both public dialogs contain keyboard focus, restore it, and pass axe", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 910 });
    await page.goto("/");
    await page.getByLabel("Color theme").selectOption("dark");
    for (const name of ["Estimate Studio plan", "Launch live demo"]) {
      const opener = page.getByRole("button", { name, exact: true }).first();
      await opener.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      const inside = () =>
        dialog.evaluate((e) => e.contains(document.activeElement));
      await expect.soft.poll(inside, { timeout: 600 }).toBe(true);
      for (const key of ["Shift+Tab", "Tab", "Tab"]) {
        await page.keyboard.press(key);
        expect.soft(await inside()).toBe(true);
      }
      if (name.startsWith("Estimate")) {
        await dialog.getByText("Lock local quote").click();
        await expect(dialog.getByText(/Save \$1,080/)).toBeVisible();
      }
      const scan = await new AxeBuilder({ page }).analyze();
      expect
        .soft(
          scan.violations
            .filter((v) => ["critical", "serious"].includes(v.impact || ""))
            .map((v) => [
              v.id,
              v.nodes.map((n) => [n.target, n.failureSummary]),
            ]),
        )
        .toEqual([]);
      if (name.startsWith("Estimate")) {
        await dialog.getByText("Monthly", { exact: true }).click();
        expect
          .soft(await dialog.innerText())
          .not.toContain("Estimate prepared locally");
      }
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      expect
        .soft(await opener.evaluate((e) => e === document.activeElement))
        .toBe(true);
    }
  });

  test("reduced motion risk jump completes immediately", async ({ page }) => {
    await page.goto("/");
    const target = button(page, "Inspect risk chain");
    await target.scrollIntoViewIfNeeded();
    await target.click();
    const positions = await page.evaluate(async () => {
      const values = [];
      for (let i = 0; i < 6; i++) {
        await new Promise(requestAnimationFrame);
        values.push(scrollY);
      }
      return values;
    });
    expect(new Set(positions).size).toBe(1);
  });
});
