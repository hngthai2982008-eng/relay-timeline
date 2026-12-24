import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  difference,
  finish,
  orderIssue,
  validDates,
  price,
} from "../src/lib/calendar";
import { PRICING_PLANS } from "../src/app/relay/data";

test("month end, leap years and invalid dates", () => {
  assert.equal(advance("2026-01-31", 1), "2026-02-01");
  assert.equal(advance("2024-02-28", 1), "2024-02-29");
  assert.equal(advance("2024-02-29", 1), "2024-03-01");
  assert.equal(validDates("2026-02-29", 1), false);
  assert.equal(validDates("9999-12-31", 2), false);
});
test("daylight-saving weeks remain seven calendar days", () => {
  for (const day of ["2026-03-06", "2026-10-30", "2026-03-27", "2026-10-23"]) {
    assert.equal(difference(day, advance(day, 7)), 7);
    assert.equal(advance(advance(day, 7), -7), day);
  }
});
test("inclusive end date, minimum duration and both sides of a dependency", () => {
  const a = {
    title: "First",
    id: "a",
    start: "2026-05-16",
    duration: 1,
    dependsOn: null,
    version: 1,
  };
  const b = {
    ...a,
    title: "Second",
    id: "b",
    start: "2026-05-17",
    dependsOn: "a",
  };
  assert.equal(validDates(a.start, 0), false);
  assert.equal(validDates(a.start, 1), true);
  assert.equal(finish(a), a.start);
  assert.equal(orderIssue(b, [a]), "");
  assert.ok(orderIssue({ ...b, start: a.start }, [a]));
  assert.ok(orderIssue({ ...a, duration: 2 }, [a, b], a.id));
  assert.ok(orderIssue({ ...a, dependsOn: "b" }, [a, b], a.id));
});
test("annual estimate uses annual per-seat rate and full-year savings", () => {
  const team = PRICING_PLANS[1];
  assert.equal(price(team, "monthly", 3).monthly, 42);
  assert.deepEqual(price(team, "annual", 3), {
    unit: 11,
    monthly: 33,
    savings: 108,
  });
  assert.equal(price(PRICING_PLANS[0], "annual", 5).monthly, 0);
});
