import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LISTING_CATEGORY_VALUES,
  LISTING_REPORT_REASON_VALUES,
  REVIEW_TAG_KINDS,
  REVIEW_TAG_VALUES,
  REVIEW_TAGS,
} from "./constants";

const slugsOf = (kind: string) =>
  REVIEW_TAGS.filter((t) => t.kind === kind)
    .map((t) => t.value)
    .sort();

describe("REVIEW_TAGS classification", () => {
  it("gives every tag a valid kind", () => {
    for (const tag of REVIEW_TAGS) {
      assert.ok(
        (REVIEW_TAG_KINDS as readonly string[]).includes(tag.kind),
        `${tag.value} has no valid kind`,
      );
    }
  });

  it("has unique slugs, all accepted by validation", () => {
    assert.equal(new Set(REVIEW_TAG_VALUES).size, REVIEW_TAGS.length);
    assert.deepEqual(
      REVIEW_TAG_VALUES,
      REVIEW_TAGS.map((t) => t.value),
    );
  });

  it("classifies pros as in the runbook", () => {
    assert.deepEqual(
      slugsOf("pro"),
      [
        "paid_on_time",
        "overtime_paid",
        "super_paid",
        "regular_hours",
        "breaks_given",
        "training_provided",
        "safety_gear_provided",
        "transport_provided",
        "accommodation_provided",
        "flexible_roster",
        "supportive_team",
      ].sort(),
    );
  });

  it("classifies cons as in the runbook", () => {
    assert.deepEqual(
      slugsOf("con"),
      [
        "late_pay",
        "hours_cut_often",
        "heat_exposure",
        "rent_deducted_from_pay",
        "weather_dependent",
        "remote_location",
        "unpaid_overtime",
        "no_breaks",
        "short_notice_shifts",
      ].sort(),
    );
  });
});

describe("LISTING_CATEGORIES", () => {
  it("has unique slugs that fit the DB check", () => {
    for (const list of [LISTING_CATEGORY_VALUES, LISTING_REPORT_REASON_VALUES]) {
      assert.equal(new Set(list).size, list.length);
      for (const slug of list) assert.match(slug, /^[a-z_]+$/);
    }
  });
});
