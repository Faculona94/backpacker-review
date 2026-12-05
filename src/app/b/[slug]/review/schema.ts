import { z } from "zod";

import {
  COUNTS_88_DAYS_VALUES,
  EMPLOYMENT_BASIS_VALUES,
  EMPLOYMENT_TYPE_VALUES,
  JOB_ROLE_VALUES,
  PAY_TYPE_VALUES,
  RATING_LABELS,
  REVIEW_COMMENT_MAX,
  REVIEW_TAG_VALUES,
  type RatingKey,
} from "@/lib/constants";

const emptyToUndefined = (v: unknown) =>
  v === "" || v === null ? undefined : v;

const optionalInt = (min: number, max: number, message: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: message })
      .int(message)
      .min(min, message)
      .max(max, message)
      .optional(),
  );

const yesNo = (message: string) =>
  z.enum(["yes", "no"], { error: message }).transform((v) => v === "yes");

const rating = (key: RatingKey) => {
  const message = `Rate ${RATING_LABELS[key].toLowerCase()} from 1 to 5.`;
  return z.coerce
    .number()
    .int()
    .min(1, message)
    .max(5, message);
};

export const reviewSchema = z
  .object({
    role: z.enum(JOB_ROLE_VALUES, { error: "Choose your role." }),
    employment_type: z.enum(EMPLOYMENT_TYPE_VALUES, {
      error: "Say if you still work there.",
    }),
    employment_basis: z.enum(EMPLOYMENT_BASIS_VALUES, {
      error: "Say if you were full-time, part-time or casual.",
    }),
    period_month: optionalInt(1, 12, "Choose the month you finished."),
    period_year: optionalInt(2000, 2100, "Choose the year you finished."),
    pay_type: z.enum(PAY_TYPE_VALUES, { error: "Choose how you were paid." }),
    hourly_rate: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: "Enter the hourly pay in AUD." })
        .min(1, "Enter the hourly pay in AUD.")
        .max(200, "Enter the hourly pay in AUD.")
        .optional(),
    ),
    weekly_hours: optionalInt(
      1,
      100,
      "Hours per week must be between 1 and 100.",
    ),
    got_payslip: yesNo("Say if you got payslips."),
    cash_no_receipt: yesNo("Say if you were paid cash without a receipt."),
    unpaid_trial: yesNo("Say if there was an unpaid trial."),
    counts_88_days: z.enum(COUNTS_88_DAYS_VALUES, {
      error: "Say if it counts for the 88 days.",
    }),
    rating_pay: rating("pay"),
    rating_conditions: rating("conditions"),
    rating_treatment: rating("treatment"),
    rating_accommodation: optionalInt(
      1,
      5,
      `Rate ${RATING_LABELS.accommodation.toLowerCase()} from 1 to 5.`,
    ),
    tags: z
      .array(z.enum(REVIEW_TAG_VALUES, { error: "Unknown tag." }))
      .transform((tags) => [...new Set(tags)]),
    comment: z
      .string()
      .trim()
      .max(
        REVIEW_COMMENT_MAX,
        `Keep the comment under ${REVIEW_COMMENT_MAX} characters.`,
      )
      .transform((v) => (v === "" ? null : v)),
  })
  .superRefine((r, ctx) => {
    if (r.employment_type === "former") {
      if (r.period_month === undefined || r.period_year === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["period_month"],
          message: "Choose when you finished.",
        });
      } else {
        const now = new Date();
        const finished = r.period_year * 12 + r.period_month;
        const current = now.getFullYear() * 12 + now.getMonth() + 1;
        if (finished > current) {
          ctx.addIssue({
            code: "custom",
            path: ["period_month"],
            message: "The finish date can't be in the future.",
          });
        }
      }
    }
    if (r.pay_type === "hourly" && r.hourly_rate === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["hourly_rate"],
        message: "Enter the hourly pay in AUD.",
      });
    }
  })
  // Forma de la fila en DB: "current" no guarda fecha; "piece" no guarda tarifa.
  .transform((r) => ({
    ...r,
    period_month:
      r.employment_type === "former" ? (r.period_month ?? null) : null,
    period_year:
      r.employment_type === "former" ? (r.period_year ?? null) : null,
    hourly_rate:
      r.pay_type === "hourly"
        ? Math.round((r.hourly_rate ?? 0) * 100) / 100
        : null,
    weekly_hours: r.weekly_hours ?? null,
    rating_accommodation: r.rating_accommodation ?? null,
  }));

export type ReviewInput = z.output<typeof reviewSchema>;

export type ReviewFormState =
  | { status: "idle" }
  | { status: "error"; messages: string[] }
  | { status: "published" }
  | { status: "held"; messages: string[] };

/** Lee el FormData del form de reseña con los nombres de columna. */
export function reviewFormFields(formData: FormData) {
  const field = (name: string) => formData.get(name) ?? "";
  return {
    role: field("role"),
    employment_type: field("employment_type"),
    employment_basis: field("employment_basis"),
    period_month: field("period_month"),
    period_year: field("period_year"),
    pay_type: field("pay_type"),
    hourly_rate: field("hourly_rate"),
    weekly_hours: field("weekly_hours"),
    got_payslip: field("got_payslip"),
    cash_no_receipt: field("cash_no_receipt"),
    unpaid_trial: field("unpaid_trial"),
    counts_88_days: field("counts_88_days"),
    rating_pay: field("rating_pay"),
    rating_conditions: field("rating_conditions"),
    rating_treatment: field("rating_treatment"),
    rating_accommodation: field("rating_accommodation"),
    tags: formData.getAll("tags"),
    comment: field("comment"),
  };
}
