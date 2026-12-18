import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MINIMUM_WAGE } from "./constants";
import {
  isBelowMinimum,
  reportChips,
  reportedAgo,
  type ReportFactsInput,
} from "./report-facts";

const base: ReportFactsInput = {
  pay_type: "hourly",
  hourly_rate: 35,
  employment_basis: "casual",
  got_payslip: true,
  cash_no_receipt: false,
  unpaid_trial: false,
  counts_88_days: "na",
};

describe("isBelowMinimum", () => {
  it("compares casuals with the casual minimum", () => {
    assert.equal(isBelowMinimum({ ...base, hourly_rate: MINIMUM_WAGE.casual - 0.01 }), true);
    assert.equal(isBelowMinimum({ ...base, hourly_rate: MINIMUM_WAGE.casual }), false);
  });

  it("compares other contracts (or none) with the base minimum", () => {
    const r = { ...base, employment_basis: null, hourly_rate: 30 };
    assert.equal(isBelowMinimum(r), false);
    assert.equal(isBelowMinimum({ ...r, hourly_rate: MINIMUM_WAGE.base - 1 }), true);
  });

  it("ignores piece rates", () => {
    assert.equal(isBelowMinimum({ ...base, pay_type: "piece", hourly_rate: null }), false);
  });
});

describe("reportChips", () => {
  it("puts negatives first and caps at 3", () => {
    const chips = reportChips({
      ...base,
      hourly_rate: 20,
      unpaid_trial: true,
      cash_no_receipt: true,
      got_payslip: false,
      counts_88_days: "yes",
    });
    assert.deepEqual(
      chips.map((c) => c.label),
      ["Below minimum wage", "Unpaid trial", "Paid cash, no receipt"],
    );
  });

  it("shows payslip and 88 days when nothing is wrong", () => {
    const chips = reportChips({ ...base, counts_88_days: "yes" });
    assert.deepEqual(chips, [
      { label: "Payslip provided", tone: "good" },
      { label: "Counts for 88 days", tone: "good" },
    ]);
  });
});

describe("reportedAgo", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  it("formats relative days, weeks and months", () => {
    assert.equal(reportedAgo("2026-12-14T08:00:00Z", now), "Reported today");
    assert.equal(reportedAgo("2026-12-13T08:00:00Z", now), "Reported yesterday");
    assert.equal(reportedAgo("2026-12-10T12:00:00Z", now), "Reported 4 days ago");
    assert.equal(reportedAgo("2026-12-01T12:00:00Z", now), "Reported 1 week ago");
    assert.equal(reportedAgo("2026-10-01T12:00:00Z", now), "Reported 2 months ago");
  });
});
