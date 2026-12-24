import { test, expect } from "@playwright/test";
import { signIn, headers, login, seed } from "./flows";

test("capture the production workflow with fictional data", async ({
  page,
  request,
  browser,
}) => {
  async function capture(name: string) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "docs/images/" + name + ".png",
      animations: "disabled",
    });
  }
  await page.goto("/");
  await capture("landing");
  await page.goto("/sign-in");
  await capture("sign-in");
  await signIn(page);
  await capture("projects");
  await page.getByRole("link", { name: /Mobile checkout/ }).click();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await capture("timeline");
  await page.setViewportSize({ width: 390, height: 940 });
  await page.getByLabel("Color theme").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await capture("mobile-dark");

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByLabel("Color theme").selectOption("light");
  const { path, task, taskPath } = await seed(page.request);
  await page
    .getByRole("button", { name: "Edit " + task.title, exact: true })
    .click();
  await page.getByLabel("Task title").fill("Checkout review");
  await login(request, "owner");
  const created = await request.post(path + "/tasks", {
    headers,
    data: { title: "Device testing", start: "2026-05-21", duration: 2 },
  });
  expect(created.status()).toBe(201);
  const updated = await request.patch(taskPath, {
    headers,
    data: { version: task.version, dependsOn: (await created.json()).id },
  });
  expect(updated.status()).toBe(200);
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.locator(".conflict")).toContainText(
    "Starts after Device testing",
  );
  await capture("conflict");
  await page.goto("/");
  await page.getByLabel("Color theme").selectOption("dark");
  await page.getByRole("button", { name: "Estimate Studio plan" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Lock local quote").click();
  await expect(dialog.getByText(/Estimate prepared/)).toBeVisible();
  await capture("annual-dark");
  await dialog.getByText("Open live demo").click();
  await expect(dialog.getByText("Exit demo")).toBeVisible();
  await capture("demo-dark");
  const separate = await browser.newContext();
  try {
    await login(separate.request, "unassigned");
    const empty = await separate.newPage();
    await empty.goto("/app");
    await expect(empty.getByRole("heading")).toContainText("no team");
    await expect(empty.getByText(/Sign out and choose/)).toBeVisible();
    await empty.evaluate(() => document.fonts.ready);
    await empty.screenshot({
      path: "docs/images/no-team.png",
      animations: "disabled",
    });
  } finally {
    await separate.close();
  }
});
