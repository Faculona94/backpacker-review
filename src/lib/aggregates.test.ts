import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  belowMinimumWage,
  factTiles,
  overallScore,
  statsSummary,
  toStats,
  topTags,
  type ReviewStats,
} from "./aggregates";
import { MINIMUM_WAGE } from "./constants";

const stats = (over: Partial<ReviewStats> = {}): ReviewStats => ({
  ...toStats({
    review_count: 4,
    avg_pay: 4,
    avg_conditions: 4.5,
    avg_treatment: 4.4,
    avg_accommodation: null,
    payslip_count: 3,
    counts_88_yes: 3,
    counts_88_applicable: 4,
    unpaid_trial_count: 0,
    hourly_count: 4,
    avg_hourly: 30.4,
    min_hourly_casual: null,
    min_hourly_other: 29,
    last_review_at: null,
  }),
  ...over,
});

describe("toStats", () => {
  it("treats a missing row as no reviews", () => {
    const s = toStats(null);
    assert.equal(s.reviewCount, 0);
    assert.equal(overallScore(s), null);
    assert.equal(statsSummary(s), "");
  });
});

describe("overallScore", () => {
  it("averages pay, conditions and treatment, ignoring accommodation", () => {
    assert.equal(overallScore(stats({ avgAccommodation: 1 })), 4.3);
  });

  it("works with just the averages the map pin carries", () => {
    const pin = { reviewCount: 2, avgPay: 3.5, avgConditions: 3.5, avgTreatment: 4 };
    assert.equal(overallScore(pin), 3.7);
    assert.equal(overallScore({ ...pin, reviewCount: 0 }), null);
  });
});

describe("belowMinimumWage", () => {
  it("is false when every hourly rate meets its minimum", () => {
    assert.equal(belowMinimumWage(stats()), false);
    assert.equal(
      belowMinimumWage(stats({ minHourlyCasual: MINIMUM_WAGE.casual })),
      false,
    );
  });

  it("compares casual pay with the casual minimum", () => {
    // $30/h is above the base minimum but below the casual one.
    assert.equal(belowMinimumWage(stats({ minHourlyCasual: 30 })), true);
  });

  it("compares full-time, part-time and unknown pay with the base minimum", () => {
    assert.equal(belowMinimumWage(stats({ minHourlyOther: 26 })), true);
    assert.equal(belowMinimumWage(stats({ minHourlyOther: 30 })), false);
  });

  it("ignores piece-rate-only businesses", () => {
    assert.equal(
      belowMinimumWage(
        stats({ minHourlyCasual: null, minHourlyOther: null, avgHourly: null }),
      ),
      false,
    );
  });
});

describe("factTiles", () => {
  const byKey = (s: ReviewStats) =>
    Object.fromEntries(factTiles(s).map((t) => [t.key, t]));

  it("shows the good fact when most reviews report it", () => {
    const t = byKey(stats());
    assert.deepEqual(t.payslip, {
      key: "payslip",
      label: "Got payslips",
      value: "3 of 4",
      tone: "good",
    });
    assert.equal(t["88_days"].label, "Counts for 88 days");
    assert.equal(t.pay.value, "$30.40/h");
  });

  it("shows the bad fact with its own count otherwise (ties included)", () => {
    const t = byKey(stats({ payslipCount: 2, counts88Yes: 1 }));
    assert.deepEqual(t.payslip, {
      key: "payslip",
      label: "No payslip",
      value: "2 of 4",
      tone: "bad",
    });
    assert.equal(t["88_days"].label, "Doesn't count for 88 days");
    assert.equal(t["88_days"].value, "3 of 4");
  });

  it("flags any unpaid trial", () => {
    assert.equal(byKey(stats({ unpaidTrialCount: 1 })).unpaid_trial.tone, "bad");
    assert.equal(byKey(stats()).unpaid_trial.label, "No unpaid trial");
  });

  it("handles piece rate only and 88 days not applicable", () => {
    const t = byKey(stats({ avgHourly: null, counts88Applicable: 0 }));
    assert.equal(t.pay.value, "Piece rate");
    assert.equal(t["88_days"].tone, "neutral");
  });
});

describe("topTags", () => {
  const reviews = [
    ["paid_on_time", "late_pay", "heat_exposure"],
    ["paid_on_time", "transport_provided", "heat_exposure"],
    ["paid_on_time", "super_paid", "remote_location"],
    ["super_paid", "flexible_roster", "unpaid_overtime"],
    ["breaks_given"],
    [],
  ];

  it("counts mentions per kind, most mentioned first, top 3", () => {
    assert.deepEqual(
      topTags(reviews, "pro").map((t) => [t.value, t.count]),
      [
        ["paid_on_time", 3],
        ["super_paid", 2],
        ["breaks_given", 1],
      ],
    );
    assert.deepEqual(
      topTags(reviews, "con").map((t) => [t.value, t.count]),
      [
        ["heat_exposure", 2],
        ["late_pay", 1],
        ["unpaid_overtime", 1],
      ],
    );
  });

  it("breaks ties by REVIEW_TAGS order and carries labels", () => {
    const top = topTags([["remote_location", "late_pay"]], "con");
    assert.deepEqual(
      top,
      [
        { value: "late_pay", label: "Late pay", count: 1 },
        { value: "remote_location", label: "Remote location", count: 1 },
      ],
    );
  });

  it("ignores unknown slugs and duplicate tags within a review", () => {
    assert.deepEqual(
      topTags([["paid_on_time", "paid_on_time", "not_a_tag"]], "pro"),
      [{ value: "paid_on_time", label: "Paid on time", count: 1 }],
    );
  });

  it("returns nothing when there are no tags of that kind", () => {
    assert.deepEqual(topTags([["paid_on_time"], []], "con"), []);
    assert.deepEqual(topTags([], "pro"), []);
  });

  it("respects a custom limit", () => {
    assert.equal(topTags(reviews, "pro", 5).length, 5);
  });
});
