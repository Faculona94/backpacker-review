import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pickRegion, regionFactTiles, regionGoal } from "./region-facts";

describe("pickRegion", () => {
  it("uses the chosen region when it is valid", () => {
    assert.equal(pickRegion({ chosen: "byron_bay", lat: -33.9, lng: 115 }).value, "byron_bay");
  });

  it("ignores an unknown choice and picks the nearest pilot", () => {
    // Brisbane: más cerca de Byron Bay.
    assert.equal(pickRegion({ chosen: "nope", lat: -27.47, lng: 153.03 }).value, "byron_bay");
    // Perth: más cerca de Margaret River.
    assert.equal(pickRegion({ lat: -31.95, lng: 115.86 }).value, "margaret_river");
  });

  it("defaults to Margaret River without choice or location", () => {
    assert.equal(pickRegion({}).value, "margaret_river");
    assert.equal(pickRegion({ lat: Number.NaN, lng: 150 }).value, "margaret_river");
  });
});

describe("regionFactTiles", () => {
  const facts = { reports: 6, payslip: 4, cash_no_receipt: 2, counts_88: 3 };

  it("shows counts, never percentages", () => {
    assert.deepEqual(
      regionFactTiles(facts)?.map((t) => `${t.value} ${t.label}`),
      ["4 of 6 got a payslip", "2 paid cash, no receipt", "3 count for 88 days"],
    );
  });

  it("uses the singular for one 88-day report", () => {
    assert.equal(regionFactTiles({ ...facts, counts_88: 1 })?.[2].label, "counts for 88 days");
  });

  it("hides the facts below 3 reports", () => {
    assert.equal(regionFactTiles({ ...facts, reports: 2 }), null);
    assert.equal(regionFactTiles({ ...facts, reports: 0 }), null);
    assert.notEqual(regionFactTiles({ ...facts, reports: 3 }), null);
  });
});

describe("regionGoal", () => {
  it("labels and fills the bar", () => {
    assert.deepEqual(regionGoal(7, 20), { label: "7 of 20 reports", percent: 35 });
    assert.deepEqual(regionGoal(0, 20), { label: "0 of 20 reports", percent: 0 });
  });

  it("caps the bar at 100%", () => {
    assert.equal(regionGoal(25, 20).percent, 100);
  });
});
