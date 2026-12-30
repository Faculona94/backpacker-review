import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  EMPTY_REVIEW_VALUES,
  REVIEW_STEPS,
  reviewFormFields,
  reviewSchema,
  toFormValues,
  validateStep,
  type ReviewFormValues,
} from "./schema";

/** Reseña mínima válida: solo los obligatorios del SPEC (1–4, 5, 8, 9, 10). */
const valid = (over: Partial<ReviewFormValues> = {}): ReviewFormValues => ({
  ...EMPTY_REVIEW_VALUES,
  job_type: "farm",
  role: "fruit_picker",
  employment_basis: "casual",
  employment_type: "current",
  pay_type: "hourly",
  hourly_rate: "31.5",
  payslip: "yes",
  cash_no_receipt: "no",
  trial_length: "none",
  counts_88_days: "yes",
  ...over,
});

describe("validateStep", () => {
  it("accepts every step of a valid review", () => {
    for (const step of REVIEW_STEPS) {
      assert.deepEqual(validateStep(step.id, valid()), {}, step.id);
    }
  });

  it("requires the kind of work", () => {
    assert.ok(validateStep("job", EMPTY_REVIEW_VALUES).job_type);
  });

  it("requires a role that belongs to the kind of work", () => {
    assert.ok(validateStep("role", valid({ role: "" })).role);
    assert.equal(
      validateStep("role", valid({ role: "barista" })).role,
      "Choose a role for this kind of work.",
    );
    assert.deepEqual(validateStep("role", valid({ job_type: "hospitality", role: "barista" })), {});
  });

  it("requires contract and, for former workers, when they finished", () => {
    const e = validateStep("contract", valid({ employment_basis: "", employment_type: "" }));
    assert.ok(e.employment_basis && e.employment_type);
    assert.ok(validateStep("contract", valid({ employment_type: "former" })).period_month);
    assert.deepEqual(
      validateStep("contract", valid({ employment_type: "former", period_month: "3", period_year: "2025" })),
      {},
    );
    assert.equal(
      validateStep("contract", valid({ employment_type: "former", period_month: "12", period_year: "2099" })).period_month,
      "The finish date can't be in the future.",
    );
    assert.ok(validateStep("contract", valid({ weekly_hours: "120" })).weekly_hours);
  });

  it("requires the amount for hourly pay, and amount + unit for piece rates", () => {
    assert.ok(validateStep("pay", valid({ hourly_rate: "" })).hourly_rate);
    const piece = validateStep("pay", valid({ pay_type: "piece", hourly_rate: "" }));
    assert.ok(piece.piece_rate && piece.piece_unit);
    assert.deepEqual(
      validateStep("pay", valid({ pay_type: "piece", piece_rate: "2.5", piece_unit: "bucket" })),
      {},
    );
    assert.ok(validateStep("pay", valid({ pay_type: "piece", piece_rate: "2", piece_unit: "barrel" })).piece_unit);
  });

  it("requires payslip and cash, keeps paid on time and super optional", () => {
    const e = validateStep("payslip", valid({ payslip: "", cash_no_receipt: "" }));
    assert.ok(e.payslip && e.cash_no_receipt);
    assert.equal(e.paid_on_time, undefined);
    assert.equal(e.super_paid, undefined);
    assert.ok(validateStep("payslip", valid({ super_paid: "maybe" })).super_paid);
  });

  it("requires trial and 88 days", () => {
    const e = validateStep("trial", valid({ trial_length: "", counts_88_days: "" }));
    assert.ok(e.trial_length && e.counts_88_days);
  });

  it("keeps accommodation, ratings, tags and comment optional but bounded", () => {
    assert.deepEqual(validateStep("accommodation", valid()), {});
    assert.ok(
      validateStep("accommodation", valid({ accommodation_provided: "yes", accommodation_cost_week: "5000" }))
        .accommodation_cost_week,
    );
    assert.deepEqual(validateStep("ratings", valid()), {});
    assert.ok(validateStep("ratings", valid({ rating_pay: "6" })).rating_pay);
    assert.ok(validateStep("tags", valid({ tags: ["free_text"] })).tags);
    assert.ok(validateStep("comment", valid({ comment: "x".repeat(1001) })).comment);
  });
});

describe("reviewSchema (row for the DB)", () => {
  it("derives the old booleans and leaves unanswered optionals null", () => {
    const row = reviewSchema.parse(valid({ payslip: "sometimes", trial_length: "few_hours" }));
    assert.equal(row.got_payslip, false);
    assert.equal(row.unpaid_trial, true);
    assert.equal(row.cash_no_receipt, false);
    assert.equal(row.paid_on_time, null);
    assert.equal(row.super_paid, null);
    assert.equal(row.accommodation_provided, null);
    assert.equal(row.rating_pay, null);
    assert.equal(row.comment, null);
    assert.equal(row.period_month, null);
    assert.equal(row.hourly_rate, 31.5);
    assert.equal(row.piece_rate, null);
  });

  it("stores piece rates without an hourly rate", () => {
    const row = reviewSchema.parse(
      valid({ pay_type: "piece", hourly_rate: "40", piece_rate: "2.555", piece_unit: "bin" }),
    );
    assert.equal(row.hourly_rate, null);
    assert.equal(row.piece_rate, 2.56);
    assert.equal(row.piece_unit, "bin");
  });

  it("drops accommodation details when none was provided", () => {
    const row = reviewSchema.parse(
      valid({
        accommodation_provided: "no",
        accommodation_cost_week: "150",
        accommodation_deducted: "yes",
        rating_accommodation: "4",
      }),
    );
    assert.equal(row.accommodation_provided, false);
    assert.equal(row.accommodation_cost_week, null);
    assert.equal(row.accommodation_deducted, null);
    assert.equal(row.rating_accommodation, null);

    const housed = reviewSchema.parse(
      valid({
        accommodation_provided: "yes",
        accommodation_cost_week: "150",
        accommodation_deducted: "yes",
        rating_accommodation: "4",
      }),
    );
    assert.equal(housed.accommodation_cost_week, 150);
    assert.equal(housed.accommodation_deducted, true);
    assert.equal(housed.rating_accommodation, 4);
  });

  it("rejects a review that skips a required step", () => {
    assert.equal(reviewSchema.safeParse(valid({ job_type: "" })).success, false);
    assert.equal(reviewSchema.safeParse(valid({ role: "barista" })).success, false);
  });
});

describe("form round trip", () => {
  it("reads the FormData the form sends", () => {
    const values = valid({ tags: ["breaks_given", "heat_exposure"], comment: "Paid weekly" });
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) {
      if (Array.isArray(v)) v.forEach((x) => fd.append(k, x));
      else fd.set(k, v);
    }
    assert.deepEqual(reviewFormFields(fd), values);
  });

  it("loads a saved row back into the form for editing", () => {
    const row = reviewSchema.parse(valid({ super_paid: "unsure", paid_on_time: "no" }));
    const back = toFormValues(row);
    assert.equal(back.payslip, "yes");
    assert.equal(back.super_paid, "unsure");
    assert.equal(back.paid_on_time, "no");
    assert.equal(back.hourly_rate, "31.5");
    assert.equal(back.trial_length, "none");
    assert.deepEqual(reviewSchema.parse(back), row);
  });

  it("maps reviews from before the v2 form", () => {
    const back = toFormValues({
      ...reviewSchema.parse(valid()),
      job_type: null,
      payslip: null,
      trial_length: null,
      got_payslip: false,
      unpaid_trial: true,
    });
    assert.equal(back.job_type, "");
    assert.equal(back.payslip, "no");
    // "Hubo trial" sin duración: se vuelve a preguntar.
    assert.equal(back.trial_length, "");
  });
});
