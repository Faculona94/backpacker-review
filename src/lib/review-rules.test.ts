import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  draftKey,
  parseDraft,
  quarterStart,
  reviewMode,
  serializeDraft,
} from "./review-rules";

describe("quarterStart", () => {
  it("returns the first day of the calendar quarter", () => {
    assert.equal(quarterStart(new Date("2026-01-01T00:00:00Z")), "2026-01-01");
    assert.equal(quarterStart(new Date("2026-02-15T12:00:00Z")), "2026-01-01");
    assert.equal(quarterStart(new Date("2026-06-30T23:59:59Z")), "2026-04-01");
    assert.equal(quarterStart(new Date("2026-12-30T10:00:00Z")), "2026-10-01");
  });

  it("uses UTC, like the reviews.quarter column", () => {
    assert.equal(quarterStart(new Date("2026-03-31T23:59:59Z")), "2026-01-01");
    assert.equal(quarterStart(new Date("2026-04-01T00:00:00Z")), "2026-04-01");
    // 1 April 08:00 in Sydney is still 31 March in UTC.
    assert.equal(quarterStart(new Date("2026-04-01T08:00:00+11:00")), "2026-01-01");
  });
});

describe("reviewMode (1 review per user / business / quarter)", () => {
  // La query trae solo la reseña del trimestre actual: el trimestre siguiente
  // no la encuentra y abre una nueva.
  it("starts a new review when there is none this quarter", () => {
    assert.equal(reviewMode(null), "new");
  });

  it("edits the review from the same quarter, published or held", () => {
    assert.equal(reviewMode({ status: "published" }), "edit");
    assert.equal(reviewMode({ status: "held" }), "edit");
  });

  it("blocks when this quarter's review was taken down", () => {
    assert.equal(reviewMode({ status: "hidden" }), "blocked");
    assert.equal(reviewMode({ status: "removed" }), "blocked");
  });

  it("same quarter → edit, next quarter → new", () => {
    const review = { status: "published", quarter: quarterStart(new Date("2026-11-20T00:00:00Z")) };
    const find = (now: Date) => (review.quarter === quarterStart(now) ? review : null);
    assert.equal(reviewMode(find(new Date("2026-12-31T23:00:00Z"))), "edit");
    assert.equal(reviewMode(find(new Date("2027-01-01T00:00:00Z"))), "new");
  });
});

describe("draft (survives the login round trip)", () => {
  const template = { job_type: "", role: "", tags: [] as string[], comment: "" };

  it("keys drafts by business", () => {
    assert.notEqual(draftKey("a"), draftKey("b"));
  });

  it("round-trips values and step", () => {
    const values = { job_type: "farm", role: "fruit_picker", tags: ["breaks_given"], comment: "Paid weekly" };
    const raw = serializeDraft({ values, step: 9 });
    assert.deepEqual(parseDraft(raw, template, 9), { values, step: 9 });
  });

  it("fills missing fields from the template and clamps the step", () => {
    const raw = JSON.stringify({ v: 1, values: { job_type: "hostel" }, step: 42 });
    assert.deepEqual(parseDraft(raw, template, 9), {
      values: { job_type: "hostel", role: "", tags: [], comment: "" },
      step: 9,
    });
  });

  it("ignores empty, corrupt or foreign data", () => {
    assert.equal(parseDraft(null, template, 9), null);
    assert.equal(parseDraft("{not json", template, 9), null);
    assert.equal(parseDraft("[]", template, 9), null);
    assert.equal(parseDraft(JSON.stringify({ v: 1, values: { role: 3 } }), template, 9), null);
    assert.equal(parseDraft(JSON.stringify({ v: 1, values: { tags: "farm" } }), template, 9), null);
    assert.equal(parseDraft(JSON.stringify({ v: 1, values: { unknown: "x" } }), template, 9), null);
  });

  it("drops drafts from another version", () => {
    const raw = JSON.stringify({ v: 0, values: { job_type: "farm" }, step: 1 });
    assert.equal(parseDraft(raw, template, 9), null);
  });
});
