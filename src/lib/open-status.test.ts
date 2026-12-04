import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  classifyWebsite,
  decideOpenStatus,
  websiteUrl,
  type Check,
} from "./open-status";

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

  it("a website down never hides on its own", () => {
    assert.equal(decideOpenStatus([check("website", "down", 3)]).openStatus, "unknown");
  });

  it("a website down adds to one No", () => {
    const d = decideOpenStatus([check("website", "down", 2), vote("a", false, 3)]);
    assert.equal(d.openStatus, "likely_closed");
  });

  it("a website back up stops counting", () => {
    const d = decideOpenStatus([
      check("website", "down", 2),
      check("website", "ok", 3),
      vote("a", false, 4),
    ]);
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
});

describe("websiteUrl", () => {
  it("adds https to bare domains", () => {
    assert.equal(websiteUrl("www.example.com.au")?.href, "https://www.example.com.au/");
  });

  it("keeps http(s) URLs", () => {
    assert.equal(websiteUrl("http://farm.com.au/about")?.href, "http://farm.com.au/about");
  });

  it("rejects empty, internal hosts, IPs and other schemes", () => {
    for (const raw of [
      null,
      "",
      "  ",
      "localhost",
      "http://localhost:3000",
      "http://127.0.0.1",
      "http://10.0.0.1/admin",
      "http://[::1]/",
      "ftp://example.com",
      "https://user:pass@example.com",
      "https://example.com:8080",
      "printer.local",
    ]) {
      assert.equal(websiteUrl(raw), null, String(raw));
    }
  });
});

describe("classifyWebsite", () => {
  it("network errors are down", () => {
    assert.equal(classifyWebsite({ error: true }), "down");
  });

  it("missing or broken sites are down", () => {
    for (const status of [404, 410, 500, 502, 503]) {
      assert.equal(classifyWebsite({ status }), "down", String(status));
    }
  });

  it("anything else is ok (incl. bot blocks)", () => {
    for (const status of [200, 301, 401, 403, 405, 429]) {
      assert.equal(classifyWebsite({ status }), "ok", String(status));
    }
  });
});
