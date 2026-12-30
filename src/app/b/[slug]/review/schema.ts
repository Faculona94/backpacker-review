import { z } from "zod";

import {
  ACCOMMODATION_COST_WEEK_MAX,
  COUNTS_88_DAYS_VALUES,
  EMPLOYMENT_BASIS_VALUES,
  EMPLOYMENT_TYPE_VALUES,
  JOB_ROLE_VALUES,
  JOB_TYPE_VALUES,
  PAY_TYPE_VALUES,
  PAYSLIP_VALUES,
  PIECE_RATE_MAX,
  PIECE_UNIT_VALUES,
  RATING_LABELS,
  REVIEW_COMMENT_MAX,
  REVIEW_TAG_VALUES,
  rolesForJobType,
  SUPER_VALUES,
  TRIAL_LENGTH_VALUES,
  type RatingKey,
} from "@/lib/constants";

// --- Valores del form (strings, lo que viaja en el FormData y el borrador) --

export type ReviewFormValues = {
  job_type: string;
  role: string;
  employment_basis: string;
  employment_type: string;
  period_month: string;
  period_year: string;
  weekly_hours: string;
  pay_type: string;
  hourly_rate: string;
  piece_rate: string;
  piece_unit: string;
  payslip: string;
  paid_on_time: string;
  super_paid: string;
  cash_no_receipt: string;
  trial_length: string;
  counts_88_days: string;
  accommodation_provided: string;
  accommodation_cost_week: string;
  accommodation_deducted: string;
  rating_pay: string;
  rating_conditions: string;
  rating_treatment: string;
  rating_accommodation: string;
  tags: string[];
  comment: string;
};

export const EMPTY_REVIEW_VALUES: ReviewFormValues = {
  job_type: "",
  role: "",
  employment_basis: "",
  employment_type: "",
  period_month: "",
  period_year: "",
  weekly_hours: "",
  pay_type: "hourly",
  hourly_rate: "",
  piece_rate: "",
  piece_unit: "",
  payslip: "",
  paid_on_time: "",
  super_paid: "",
  cash_no_receipt: "",
  trial_length: "",
  counts_88_days: "",
  accommodation_provided: "",
  accommodation_cost_week: "",
  accommodation_deducted: "",
  rating_pay: "",
  rating_conditions: "",
  rating_treatment: "",
  rating_accommodation: "",
  tags: [],
  comment: "",
};

type FieldName = keyof ReviewFormValues;

// --- Piezas de Zod ----------------------------------------------------------

const emptyToUndefined = (v: unknown) =>
  v === "" || v === null ? undefined : v;

const optionalNumber = (min: number, max: number, message: string, int = false) => {
  let n = z.coerce.number({ error: message }).min(min, message).max(max, message);
  if (int) n = n.int(message);
  return z.preprocess(emptyToUndefined, n.optional());
};

const optionalEnum = <T extends string>(options: readonly [T, ...T[]], message: string) =>
  z.preprocess(emptyToUndefined, z.enum(options, { error: message }).optional());

const yesNo = (message: string) => z.enum(["yes", "no"], { error: message });
const optionalYesNo = (message: string) => optionalEnum(["yes", "no"], message);

const rating = (key: RatingKey) =>
  optionalNumber(1, 5, `Rate ${RATING_LABELS[key].toLowerCase()} from 1 to 5.`, true);

// --- Pasos -------------------------------------------------------------------

/**
 * Un tema por paso. `fields` = campos que valida el paso (incluye los de pasos
 * anteriores que necesita, como `job_type` para el rol).
 */
const STEP_SHAPES = {
  job: {
    job_type: z.enum(JOB_TYPE_VALUES, { error: "Choose the kind of work." }),
  },
  role: {
    job_type: z.enum(JOB_TYPE_VALUES, { error: "Choose the kind of work." }),
    role: z.enum(JOB_ROLE_VALUES, { error: "Choose your role." }),
  },
  contract: {
    employment_basis: z.enum(EMPLOYMENT_BASIS_VALUES, {
      error: "Say if you were casual, part-time or full-time.",
    }),
    employment_type: z.enum(EMPLOYMENT_TYPE_VALUES, {
      error: "Say if you still work there.",
    }),
    period_month: optionalNumber(1, 12, "Choose the month you finished.", true),
    period_year: optionalNumber(2000, 2100, "Choose the year you finished.", true),
    weekly_hours: optionalNumber(1, 100, "Hours per week must be between 1 and 100.", true),
  },
  pay: {
    pay_type: z.enum(PAY_TYPE_VALUES, { error: "Choose how you were paid." }),
    hourly_rate: optionalNumber(1, 200, "Enter the hourly pay in AUD."),
    piece_rate: optionalNumber(0.01, PIECE_RATE_MAX, "Enter the pay per piece in AUD."),
    piece_unit: optionalEnum(PIECE_UNIT_VALUES, "Choose what each piece is."),
  },
  payslip: {
    payslip: z.enum(PAYSLIP_VALUES, { error: "Say if you got payslips." }),
    cash_no_receipt: yesNo("Say if you were paid cash without a receipt."),
    paid_on_time: optionalYesNo("Say if you were paid on time."),
    super_paid: optionalEnum(SUPER_VALUES, "Say if super was paid."),
  },
  trial: {
    trial_length: z.enum(TRIAL_LENGTH_VALUES, {
      error: "Say if there was an unpaid trial.",
    }),
    counts_88_days: z.enum(COUNTS_88_DAYS_VALUES, {
      error: "Say if it counts for the 88 days.",
    }),
  },
  accommodation: {
    accommodation_provided: optionalYesNo("Say if they provided accommodation."),
    accommodation_cost_week: optionalNumber(
      0,
      ACCOMMODATION_COST_WEEK_MAX,
      "Enter the rent per week in AUD.",
    ),
    accommodation_deducted: optionalYesNo("Say if the rent came out of your pay."),
  },
  ratings: {
    rating_pay: rating("pay"),
    rating_conditions: rating("conditions"),
    rating_treatment: rating("treatment"),
    rating_accommodation: rating("accommodation"),
  },
  tags: {
    tags: z
      .array(z.enum(REVIEW_TAG_VALUES, { error: "Unknown tag." }))
      .transform((tags) => [...new Set(tags)]),
  },
  comment: {
    comment: z
      .string()
      .trim()
      .max(REVIEW_COMMENT_MAX, `Keep the comment under ${REVIEW_COMMENT_MAX} characters.`)
      .transform((v) => (v === "" ? null : v)),
  },
} as const;

export type ReviewStepId = keyof typeof STEP_SHAPES;

export const REVIEW_STEPS: readonly { id: ReviewStepId; title: string }[] = [
  { id: "job", title: "What kind of work was it?" },
  { id: "role", title: "What was your role?" },
  { id: "contract", title: "Your contract" },
  { id: "pay", title: "How much were you paid?" },
  { id: "payslip", title: "Payslips & super" },
  { id: "trial", title: "Trial & 88 days" },
  { id: "accommodation", title: "Accommodation" },
  { id: "ratings", title: "Rate it" },
  { id: "tags", title: "Pros & cons" },
  { id: "comment", title: "Anything else?" },
];

type Ctx = z.RefinementCtx;
type Parsed = Record<string, unknown>;

/** Reglas que cruzan campos. Cada una mira solo lo que su paso valida. */
const REFINES: Partial<Record<ReviewStepId, (r: Parsed, ctx: Ctx) => void>> = {
  role: (r, ctx) => {
    if (
      typeof r.job_type === "string" &&
      typeof r.role === "string" &&
      !rolesForJobType(r.job_type).some((x) => x === r.role)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["role"],
        message: "Choose a role for this kind of work.",
      });
    }
  },
  contract: (r, ctx) => {
    if (r.employment_type !== "former") return;
    if (typeof r.period_month !== "number" || typeof r.period_year !== "number") {
      ctx.addIssue({ code: "custom", path: ["period_month"], message: "Choose when you finished." });
      return;
    }
    const now = new Date();
    if (r.period_year * 12 + r.period_month > now.getFullYear() * 12 + now.getMonth() + 1) {
      ctx.addIssue({
        code: "custom",
        path: ["period_month"],
        message: "The finish date can't be in the future.",
      });
    }
  },
  pay: (r, ctx) => {
    if (r.pay_type === "hourly" && r.hourly_rate === undefined) {
      ctx.addIssue({ code: "custom", path: ["hourly_rate"], message: "Enter the hourly pay in AUD." });
    }
    if (r.pay_type === "piece") {
      if (r.piece_rate === undefined) {
        ctx.addIssue({ code: "custom", path: ["piece_rate"], message: "Enter the pay per piece in AUD." });
      }
      if (r.piece_unit === undefined) {
        ctx.addIssue({ code: "custom", path: ["piece_unit"], message: "Choose what each piece is." });
      }
    }
  },
};

function stepSchema(id: ReviewStepId) {
  const refine = REFINES[id];
  const schema = z.object(STEP_SHAPES[id]);
  return refine ? schema.superRefine((r, ctx) => refine(r, ctx)) : schema;
}

/** Errores del paso por campo (primer mensaje de cada uno). Vacío = válido. */
export function validateStep(
  id: ReviewStepId,
  values: ReviewFormValues,
): Partial<Record<FieldName, string>> {
  const result = stepSchema(id).safeParse(values);
  if (result.success) return {};
  const errors: Partial<Record<FieldName, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as FieldName;
    errors[field] ??= issue.message;
  }
  return errors;
}

// --- Schema completo (server) -------------------------------------------------

const allShapes = {
  ...STEP_SHAPES.role,
  ...STEP_SHAPES.contract,
  ...STEP_SHAPES.pay,
  ...STEP_SHAPES.payslip,
  ...STEP_SHAPES.trial,
  ...STEP_SHAPES.accommodation,
  ...STEP_SHAPES.ratings,
  ...STEP_SHAPES.tags,
  ...STEP_SHAPES.comment,
};

const yn = (v: "yes" | "no" | undefined) => (v === undefined ? null : v === "yes");
const money = (v: number) => Math.round(v * 100) / 100;

export const reviewSchema = z
  .object(allShapes)
  .superRefine((r, ctx) => {
    for (const refine of Object.values(REFINES)) refine?.(r, ctx);
  })
  // Forma de la fila en DB: se limpia lo que no aplica y se derivan los
  // booleanos que usan home, /legit y los agregados.
  .transform((r) => {
    const former = r.employment_type === "former";
    const hourly = r.pay_type === "hourly";
    const housed = r.accommodation_provided === "yes";
    return {
      job_type: r.job_type,
      role: r.role,
      employment_basis: r.employment_basis,
      employment_type: r.employment_type,
      period_month: former ? (r.period_month ?? null) : null,
      period_year: former ? (r.period_year ?? null) : null,
      weekly_hours: r.weekly_hours ?? null,
      pay_type: r.pay_type,
      hourly_rate: hourly ? money(r.hourly_rate ?? 0) : null,
      piece_rate: hourly ? null : money(r.piece_rate ?? 0),
      piece_unit: hourly ? null : (r.piece_unit ?? null),
      payslip: r.payslip,
      got_payslip: r.payslip === "yes",
      cash_no_receipt: r.cash_no_receipt === "yes",
      paid_on_time: yn(r.paid_on_time),
      super_paid: r.super_paid ?? null,
      trial_length: r.trial_length,
      unpaid_trial: r.trial_length !== "none",
      counts_88_days: r.counts_88_days,
      accommodation_provided: yn(r.accommodation_provided),
      accommodation_cost_week:
        housed && r.accommodation_cost_week !== undefined
          ? money(r.accommodation_cost_week)
          : null,
      accommodation_deducted: housed ? yn(r.accommodation_deducted) : null,
      rating_pay: r.rating_pay ?? null,
      rating_conditions: r.rating_conditions ?? null,
      rating_treatment: r.rating_treatment ?? null,
      rating_accommodation: housed ? (r.rating_accommodation ?? null) : null,
      tags: r.tags,
      comment: r.comment,
    };
  });

export type ReviewInput = z.output<typeof reviewSchema>;

export type ReviewFormState =
  | { status: "idle" }
  | { status: "error"; messages: string[] }
  | { status: "published"; first: boolean }
  | { status: "held"; messages: string[] };

/** Lee el FormData del form de reseña con los nombres de columna. */
export function reviewFormFields(formData: FormData): ReviewFormValues {
  const values = { ...EMPTY_REVIEW_VALUES };
  for (const key of Object.keys(values) as FieldName[]) {
    if (key === "tags") {
      values.tags = formData.getAll("tags").filter((t) => typeof t === "string");
    } else {
      const v = formData.get(key);
      values[key] = typeof v === "string" ? v : "";
    }
  }
  return values;
}

/** Fila guardada → valores del form (modo edición). */
export function toFormValues(r: {
  job_type: string | null;
  role: string;
  employment_basis: string | null;
  employment_type: string;
  period_month: number | null;
  period_year: number | null;
  weekly_hours: number | null;
  pay_type: string;
  hourly_rate: number | null;
  piece_rate: number | null;
  piece_unit: string | null;
  payslip: string | null;
  got_payslip: boolean;
  cash_no_receipt: boolean;
  paid_on_time: boolean | null;
  super_paid: string | null;
  trial_length: string | null;
  unpaid_trial: boolean;
  counts_88_days: string;
  accommodation_provided: boolean | null;
  accommodation_cost_week: number | null;
  accommodation_deducted: boolean | null;
  rating_pay: number | null;
  rating_conditions: number | null;
  rating_treatment: number | null;
  rating_accommodation: number | null;
  tags: string[];
  comment: string | null;
}): ReviewFormValues {
  const str = (v: number | string | null) => (v === null ? "" : String(v));
  const bool = (v: boolean | null) => (v === null ? "" : v ? "yes" : "no");
  return {
    // Reseñas anteriores al form v2: sin tipo (se elige de nuevo) y con los
    // sí/no viejos como mejor aproximación.
    job_type: r.job_type ?? "",
    role: r.role,
    employment_basis: r.employment_basis ?? "",
    employment_type: r.employment_type,
    period_month: str(r.period_month),
    period_year: str(r.period_year),
    weekly_hours: str(r.weekly_hours),
    pay_type: r.pay_type,
    hourly_rate: str(r.hourly_rate),
    piece_rate: str(r.piece_rate),
    piece_unit: r.piece_unit ?? "",
    payslip: r.payslip ?? (r.got_payslip ? "yes" : "no"),
    paid_on_time: bool(r.paid_on_time),
    super_paid: r.super_paid ?? "",
    cash_no_receipt: bool(r.cash_no_receipt),
    trial_length: r.trial_length ?? (r.unpaid_trial ? "" : "none"),
    counts_88_days: r.counts_88_days,
    accommodation_provided: bool(r.accommodation_provided),
    accommodation_cost_week: str(r.accommodation_cost_week),
    accommodation_deducted: bool(r.accommodation_deducted),
    rating_pay: str(r.rating_pay),
    rating_conditions: str(r.rating_conditions),
    rating_treatment: str(r.rating_treatment),
    rating_accommodation: str(r.rating_accommodation),
    tags: r.tags,
    comment: r.comment ?? "",
  };
}
