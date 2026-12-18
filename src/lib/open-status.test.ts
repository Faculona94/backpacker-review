import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { decideOpenStatus, type Check } from "./open-status";

const at = (day: number) => new Date(Date.UTC(2026, 11, day)).toISOString();
const vote = (userId: string, yes: boolean, day: number): Check => ({
  source: "community",
  result: yes ? "open" : "closed",
  userId,
  checkedAt: at(day),
});
const check = (source: Check["source"], result: Check["result"], day: number): Check => ({
  source,
  result,
  userId: null,
  checkedAt: at(day),
});

describe("decideOpenStatus", () => {
  it("is unknown without signals", () => {
    assert.deepEqual(decideOpenStatus([]), { openStatus: "unknown", lastVerifiedAt: null });
  });

  it("a Yes confirms open with its date", () => {
    assert.deepEqual(decideOpenStatus([vote("a", true, 3)]), {
      openStatus: "open",
      lastVerifiedAt: at(3),
    });
  });

  it("one No is not enough", () => {
    assert.equal(decideOpenStatus([vote("a", false, 3)]).openStatus, "unknown");
  });

  it("two No from different users → likely_closed", () => {
    const d = decideOpenStatus([vote("a", false, 3), vote("b", false, 4)]);
    assert.equal(d.openStatus, "likely_closed");
  });

  it("a later Yes resets the No count", () => {
    const d = decideOpenStatus([vote("a", false, 3), vote("b", false, 4), vote("c", true, 5)]);
    assert.deepEqual(d, { openStatus: "open", lastVerifiedAt: at(5) });
  });

  it("only No after the last Yes count", () => {
    const d = decideOpenStatus([vote("a", false, 2), vote("c", true, 3), vote("b", false, 4)]);
    assert.equal(d.openStatus, "open");
  });

  it("No votes after the last Yes still hide it", () => {
    const d = decideOpenStatus([vote("c", true, 2), vote("a", false, 3), vote("b", false, 4)]);
    assert.deepEqual(d, { openStatus: "likely_closed", lastVerifiedAt: at(2) });
  });

  it("the same user voting No twice counts once", () => {
    const d = decideOpenStatus([vote("a", false, 3), vote("a", false, 4)]);
    assert.equal(d.openStatus, "unknown");
  });

  it("FSQ closed → closed, and community can't reopen it", () => {
    const d = decideOpenStatus([check("fsq", "closed", 2), vote("a", true, 3)]);
    assert.deepEqual(d, { openStatus: "closed", lastVerifiedAt: null });
  });

  it("admin closed is final for the community", () => {
    const d = decideOpenStatus([check("admin", "closed", 2), vote("a", true, 3)]);
    assert.equal(d.openStatus, "closed");
  });

  it("admin open reopens and resets the No count", () => {
    const d = decideOpenStatus([
      vote("a", false, 1),
      vote("b", false, 2),
      check("admin", "closed", 3),
      check("admin", "open", 4),
    ]);
    assert.deepEqual(d, { openStatus: "open", lastVerifiedAt: at(4) });
  });

  it("ignores input order", () => {
    const d = decideOpenStatus([vote("b", false, 4), vote("c", true, 5), vote("a", false, 3)]);
    assert.equal(d.openStatus, "open");
  });

  it("FSQ open after FSQ closed reopens as unknown and ignores older signals", () => {
    const d = decideOpenStatus([
      vote("a", true, 1),
      vote("b", false, 1),
      check("fsq", "closed", 2),
      check("fsq", "open", 3),
    ]);
    assert.deepEqual(d, { openStatus: "unknown", lastVerifiedAt: null });
  });

  it("community votes count again after an FSQ reopen", () => {
    const d = decideOpenStatus([
      check("fsq", "closed", 2),
      check("fsq", "open", 3),
      vote("a", true, 4),
    ]);
    assert.deepEqual(d, { openStatus: "open", lastVerifiedAt: at(4) });
  });

  it("admin closed after an FSQ reopen wins", () => {
    const d = decideOpenStatus([
      check("fsq", "closed", 2),
      check("fsq", "open", 3),
      check("admin", "closed", 4),
    ]);
    assert.equal(d.openStatus, "closed");
  });

  it("admin open overrides an FSQ closed", () => {
    const d = decideOpenStatus([check("fsq", "closed", 2), check("admin", "open", 3)]);
    assert.deepEqual(d, { openStatus: "open", lastVerifiedAt: at(3) });
  });
});
