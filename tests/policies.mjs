import assert from "node:assert/strict";
import pg from "pg";

export async function checkPolicies(admin, mutate) {
  const app = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await app.connect();
  const {
    rows: [task],
  } = await admin.query(
    "select project_id,id from tasks where depends_on is null order by start_date desc limit 1",
  );
  async function as(user, fn) {
    await app.query("begin");
    try {
      await app.query("select set_config('relay.user_id',$1,true)", [user]);
      await fn();
    } finally {
      await app.query("rollback");
    }
  }
  const viewer = () =>
    as("viewer", async () => {
      assert.equal(
        (await app.query("select * from tasks where id=$1", [task.id]))
          .rowCount,
        1,
      );
      assert.equal(
        (
          await app.query("update tasks set title='Unauthorized' where id=$1", [
            task.id,
          ])
        ).rowCount,
        0,
        "viewer cannot edit",
      );
      assert.equal(
        (
          await app.query(
            "update tasks set start_date=start_date+2 where id=$1",
            [task.id],
          )
        ).rowCount,
        0,
        "viewer cannot move",
      );
      assert.equal(
        (await app.query("delete from tasks where id=$1", [task.id])).rowCount,
        0,
        "viewer cannot delete",
      );
    });
  const north = () =>
    as("north", async () => {
      assert.equal(
        (
          await app.query("select * from projects where id=$1", [
            task.project_id,
          ])
        ).rowCount,
        0,
        "other team cannot read project",
      );
      assert.equal(
        (await app.query("select * from tasks where id=$1", [task.id]))
          .rowCount,
        0,
        "other team cannot read task",
      );
    });
  try {
    const {
      rows: [role],
    } = await app.query(
      "select current_user,rolsuper,rolbypassrls,pg_get_userbyid(relowner)=current_user as owns from pg_roles,pg_class where rolname=current_user and relname='tasks'",
    );
    assert.deepEqual(role, {
      current_user: "relay_app",
      rolsuper: false,
      rolbypassrls: false,
      owns: false,
    });
    await as("editor", async () =>
      assert.equal(
        (
          await app.query("update tasks set duration=duration+1 where id=$1", [
            task.id,
          ])
        ).rowCount,
        1,
      ),
    );
    assert.equal(
      (await app.query("select * from tasks")).rowCount,
      0,
      "transaction identity cleared",
    );
    await viewer();
    for (const sql of [
      "insert into projects(team_id,name) values('atlas','Unauthorized')",
      "insert into tasks(team_id,project_id,title,start_date,duration) values('atlas',$1,'Unauthorized','2026-05-10',2)",
    ]) {
      await assert.rejects(
        as("viewer", () =>
          app.query(sql, sql.includes("$1") ? [task.project_id] : []),
        ),
        { code: "42501" },
      );
    }
    await north();
    const {
      rows: [{ key }],
    } = await admin.query(
      `insert into creation_requests(team_id,user_id,request_key,record_id)
      values('atlas','editor',gen_random_uuid(),$1) returning request_key as key`,
      [task.project_id],
    );
    for (const actor of ["editor", "owner", "north", "viewer"]) {
      await as(actor, async () => {
        const expected = actor === "editor" ? 1 : 0;
        assert.equal(
          (
            await app.query(
              "select record_id from creation_requests where request_key=$1",
              [key],
            )
          ).rowCount,
          expected,
        );
        assert.equal(
          (
            await app.query(
              "update creation_requests set saved_version=99 where request_key=$1",
              [key],
            )
          ).rowCount,
          expected,
        );
      });
    }
    console.log("PASS creation mappings scoped to the initiating member");
    console.log(
      "PASS app role, SQL viewer denials, team isolation, transaction reset",
    );
    if (mutate) {
      assert.equal(
        (await admin.query("select current_database() as db")).rows[0].db,
        "relay_test",
      );
      for (const [policy, check, message] of [
        ["task_editor", viewer, "viewer cannot edit"],
        ["task_team", north, "other team cannot read task"],
      ]) {
        await admin.query("drop policy " + policy + " on tasks");
        await assert.rejects(check, (error) => {
          if (
            error.code !== "ERR_ASSERTION" ||
            !error.message.includes(message) ||
            error.actual !== 1 ||
            error.expected !== 0
          )
            return false;
          console.log(
            "EXPECTED FAILURE after removing",
            policy,
            "—",
            message,
            "— expected 0, actual 1",
          );
          return true;
        });
      }
    }
  } finally {
    await app.end();
  }
}
