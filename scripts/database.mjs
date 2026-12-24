import { createHash, randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { parseEnv } from "node:util";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { hashPassword } from "better-auth/crypto";

const host = "127.0.0.1";
const token = () => randomBytes(32).toString("hex");

// The package defaults to taskkill /f on Windows. Let PostgreSQL flush and
// shut down cleanly instead, only for the cluster this process started.
class LocalPostgres extends EmbeddedPostgres {
  async stop() {
    if (process.platform !== "win32") return super.stop();
    if (!this.process || this.process.exitCode !== null) return;
    const dir = this.options.databaseDir;
    const pid = Number(
      readFileSync(resolve(dir, "postmaster.pid"), "utf8").split("\n")[0],
    );
    if (pid !== this.process.pid) throw new Error("Database PID mismatch");
    execFileSync(
      resolve(
        "node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe",
      ),
      ["stop", "-D", dir, "-m", "fast", "-w"],
      { windowsHide: true },
    );
    this.process = undefined;
    if (
      !this.options.persistent &&
      resolve(dir).startsWith(resolve(".private/test-"))
    ) {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}

function configuration(test) {
  mkdirSync(".private", { recursive: true });
  const port = test ? 55311 : 55310;
  const database = test ? "relay_test" : "relay";
  const base = "http://" + host + ":" + (test ? 4311 : 4310);
  const file = ".env.local";
  const adminFile = ".private/postgres-key";
  const values = {
    DATABASE_URL:
      "postgresql://relay_app:" +
      token() +
      "@" +
      host +
      ":" +
      port +
      "/" +
      database,
    BETTER_AUTH_SECRET: token(),
    BETTER_AUTH_URL: base,
  };
  let password = token();
  if (!test) {
    if (!existsSync(file)) {
      writeFileSync(
        file,
        Object.entries(values)
          .map(([key, val]) => key + "=" + val + "\n")
          .join(""),
        { flag: "wx", mode: 0o600 },
      );
    }
    const local = parseEnv(readFileSync(file, "utf8"));
    for (const key of Object.keys(values)) values[key] = local[key];
    if (!existsSync(adminFile))
      writeFileSync(adminFile, password, { flag: "wx", mode: 0o600 });
    password = readFileSync(adminFile, "utf8").trim();
  }
  const recovery =
    "Local configuration is missing or invalid. See Local recovery in README.md.";
  if (!URL.canParse(values.DATABASE_URL)) throw new Error(recovery);
  const url = new URL(values.DATABASE_URL);
  if (
    url.hostname !== host ||
    url.port !== String(port) ||
    url.username !== "relay_app" ||
    url.pathname !== "/" + database ||
    url.search ||
    url.protocol !== "postgresql:" ||
    !/^[a-f0-9]{64}$/.test(url.password) ||
    !values.BETTER_AUTH_SECRET ||
    values.BETTER_AUTH_URL !== base
  ) {
    throw new Error(recovery);
  }
  Object.assign(process.env, values);
  return { password, appPassword: url.password, port, database };
}

export async function migrate(client) {
  const dir = "db/migrations";
  await client.query("begin");
  try {
    await client.query("select pg_advisory_xact_lock(431055310)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz default now())",
    );
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".sql"))
      .sort();
    const applied = new Map(
      (
        await client.query("select name, checksum from schema_migrations")
      ).rows.map((r) => [r.name, r.checksum]),
    );
    if ([...applied.keys()].some((name) => !files.includes(name)))
      throw new Error("Missing migration file");
    for (const name of files) {
      const sql = readFileSync(resolve(dir, name), "utf8").replaceAll(
        "\r\n",
        "\n",
      );
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (applied.has(name)) {
        if (applied.get(name) !== checksum)
          throw new Error("Migration changed: " + name);
        continue;
      }
      await client.query(sql);
      await client.query(
        "insert into schema_migrations(name,checksum) values($1,$2)",
        [name, checksum],
      );
      console.log("Applied", name);
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

const people = [
  ["owner", "Mira Bell", "atlas", "owner"],
  ["editor", "Ren Park", "atlas", "editor"],
  ["viewer", "Kai Reed", "atlas", "viewer"],
  ["north", "Lou Chen", "north", "owner"],
];

export async function seed(client, reset = false) {
  if (!reset && (await client.query("select 1 from teams limit 1")).rowCount)
    return;
  const hashes = [];
  for (let i = 0; i < people.length; i++)
    hashes.push(await hashPassword("RelayDemo!26"));
  await client.query("begin");
  try {
    if (reset)
      await client.query(
        'truncate creation_requests, tasks, projects, memberships, teams, session, account, verification, "user"',
      );
    await client.query(
      "insert into teams values ('atlas','Atlas Studio'),('north','North Works')",
    );
    for (const [index, [id, name, team, role]] of people.entries()) {
      await client.query(
        'insert into "user"(id, name, email, "emailVerified") values($1,$2,$3,true)',
        [id, name, id + "@relay.example"],
      );
      await client.query(
        'insert into account(id, "accountId", "providerId", "userId", password) values($1,$1,$2,$1,$3)',
        [id, "credential", hashes[index]],
      );
      await client.query("insert into memberships values($1,$2,$3)", [
        id,
        team,
        role,
      ]);
    }
    const {
      rows: [project],
    } = await client.query(
      "insert into projects(team_id,name) values('atlas','Mobile checkout') returning id",
    );
    const {
      rows: [task],
    } = await client.query(
      "insert into tasks(team_id,project_id,title,start_date,duration) values('atlas',$1,'Payment wireframes','2026-05-11',4) returning id",
      [project.id],
    );
    await client.query(
      "insert into tasks(team_id,project_id,title,start_date,duration,depends_on) values('atlas',$1,'Wallet states','2026-05-16',5,$2),('atlas',$1,'Checkout QA','2026-05-25',3,null)",
      [project.id, task.id],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

export async function withDatabase(test, run) {
  const { password, appPassword, port, database } = configuration(test);
  const databaseDir = test
    ? mkdtempSync(resolve(".private/test-"))
    : resolve(".private/pg");
  const server = new LocalPostgres({
    databaseDir,
    user: "postgres",
    password,
    port,
    persistent: !test,
    authMethod: "scram-sha-256",
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: [
      "-h",
      host,
      "-c",
      "shared_buffers=32MB",
      "-c",
      "max_connections=30",
    ],
    onLog(message) {
      if (/FATAL|PANIC/.test(message)) console.error(message);
    },
  });
  if (!existsSync(resolve(databaseDir, "PG_VERSION")))
    await server.initialise();
  await server.start();
  const options = { host, port, user: "postgres", password };
  const bootstrap = new pg.Client({ ...options, database: "postgres" });
  const admin = new pg.Client({ ...options, database });
  try {
    await bootstrap.connect();
    if (
      !(
        await bootstrap.query(
          "select 1 from pg_roles where rolname='relay_app'",
        )
      ).rowCount
    ) {
      // appPassword is restricted to a 64-character hex value above.
      await bootstrap.query(
        "create role relay_app login nosuperuser nobypassrls nocreatedb nocreaterole password '" +
          appPassword +
          "'",
      );
    }
    if (
      !(
        await bootstrap.query("select 1 from pg_database where datname=$1", [
          database,
        ])
      ).rowCount
    ) {
      await bootstrap.query("create database " + database);
    }
    await bootstrap.end();
    await admin.connect();
    await migrate(admin);
    if (test) await migrate(admin);
    await run(admin);
  } finally {
    await Promise.allSettled([bootstrap.end(), admin.end()]);
    await server.stop();
  }
}
