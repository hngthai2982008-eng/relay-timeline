import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { withDatabase, seed } from "./database.mjs";

mkdirSync(".private", { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = resolve(".private");
process.env.NEXT_TELEMETRY_DISABLED = "1";
const mode = process.argv[2];
const test = ["test", "e2e", "audit", "evidence", "mutation"].includes(mode);
const server = ["start", "dev", "e2e", "audit", "evidence"].includes(mode);

async function child(...args) {
  const proc = spawn(process.execPath, args, {
    stdio: "inherit",
    windowsHide: true,
  });
  const [code] = await once(proc, "exit");
  if (code !== 0) throw new Error("Check failed with exit " + code);
}

await withDatabase(test, async (admin) => {
  await seed(admin, mode === "reset");
  if (mode === "setup" || mode === "reset") {
    const result = await admin.query("select count(*) from schema_migrations");
    console.log("Relay ready.", result.rows[0].count, "migrations recorded.");
  }
  if (mode === "test" || mode === "mutation") {
    const { checkPolicies } = await import("../tests/policies.mjs");
    await checkPolicies(admin, mode === "mutation");
    if (mode === "test")
      await child("--import", "tsx", "--test", "tests/calendar.test.ts");
  }
  if (!server) return;
  if (mode === "e2e" || mode === "evidence") {
    // A fictional account without a membership, only in the disposable browser database.
    await admin.query(`insert into "user"(id,name,email,"emailVerified")
      values('unassigned','Sam Lane','unassigned@relay.example',true)`);
    await admin.query(`insert into account(id,"accountId","providerId","userId",password)
      select 'unassigned','unassigned','credential','unassigned',password from account where id='editor'`);
  }
  const web = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      mode === "dev" ? "dev" : "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      test ? "4311" : "4310",
    ],
    { stdio: "inherit", windowsHide: true },
  );
  const exited = once(web, "exit");
  try {
    if (!test) {
      const [code] = await exited;
      if (code) process.exitCode = code;
      return;
    }
    for (let i = 0; i < 120; i++) {
      if (web.exitCode !== null) throw new Error("Next.js exited early");
      if (
        await fetch(process.env.BETTER_AUTH_URL)
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      if (i === 119) throw new Error("Production server did not become ready");
      await new Promise((done) => setTimeout(done, 250));
    }
    if (mode === "audit") await child("scripts/audit.mjs");
    else
      await child(
        "node_modules/@playwright/test/cli.js",
        "test",
        mode === "e2e" ? "acceptance" : "evidence",
        ...process.argv.slice(3),
      );
  } finally {
    if (web.exitCode === null && web.signalCode === null) web.kill();
    await exited;
  }
});
