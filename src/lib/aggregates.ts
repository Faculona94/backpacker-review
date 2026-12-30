// Agregados de la ficha. Lógica pura sobre una fila de la vista
// `business_review_stats` (que ya cuenta solo reseñas `published`).

import { MINIMUM_WAGE, REVIEW_TAGS, type ReviewTagKind } from "./constants";
import { hourlyRate } from "./format";

export type ReviewStats = {
  reviewCount: number;
  avgPay: number | null;
  avgConditions: number | null;
  avgTreatment: number | null;
  avgAccommodation: number | null;
  payslipCount: number;
  counts88Yes: number;
  counts88Applicable: number;
  unpaidTrialCount: number;
  hourlyCount: number;
  avgHourly: number | null;
  minHourlyCasual: number | null;
  minHourlyOther: number | null;
  lastReviewAt: string | null;
  /** Todas las publicadas; `reviewCount` es la base de los agregados. */
  totalCount: number;
  /** Los agregados salen solo de los últimos 12 meses. */
  windowed: boolean;
  paidOnTimeYes: number;
  paidOnTimeAnswered: number;
  superYes: number;
  /** Respondieron sí o no (sin "Not sure"). */
  superAnswered: number;
  accommodationYes: number;
  accommodationAnswered: number;
  avgAccommodationCost: number | null;
  accommodationDeductedCount: number;
};

/** Fila cruda de la vista (todas las columnas llegan nullable). */
export type ReviewStatsRow = {
  review_count: number | null;
  avg_pay: number | null;
  avg_conditions: number | null;
  avg_treatment: number | null;
  avg_accommodation: number | null;
  payslip_count: number | null;
  counts_88_yes: number | null;
  counts_88_applicable: number | null;
  unpaid_trial_count: number | null;
  hourly_count: number | null;
  avg_hourly: number | null;
  min_hourly_casual: number | null;
  min_hourly_other: number | null;
  last_review_at: string | null;
  total_count: number | null;
  windowed: boolean | null;
  paid_on_time_yes: number | null;
  paid_on_time_answered: number | null;
  super_yes: number | null;
  super_answered: number | null;
  accommodation_yes: number | null;
  accommodation_answered: number | null;
  avg_accommodation_cost: number | null;
  accommodation_deducted_count: number | null;
};

export const STATS_COLUMNS =
  "review_count, avg_pay, avg_conditions, avg_treatment, avg_accommodation, payslip_count, counts_88_yes, counts_88_applicable, unpaid_trial_count, hourly_count, avg_hourly, min_hourly_casual, min_hourly_other, last_review_at, total_count, windowed, paid_on_time_yes, paid_on_time_answered, super_yes, super_answered, accommodation_yes, accommodation_answered, avg_accommodation_cost, accommodation_deducted_count";

export function toStats(row: ReviewStatsRow | null | undefined): ReviewStats {
  return {
    reviewCount: row?.review_count ?? 0,
    avgPay: row?.avg_pay ?? null,
    avgConditions: row?.avg_conditions ?? null,
    avgTreatment: row?.avg_treatment ?? null,
    avgAccommodation: row?.avg_accommodation ?? null,
    payslipCount: row?.payslip_count ?? 0,
    counts88Yes: row?.counts_88_yes ?? 0,
    counts88Applicable: row?.counts_88_applicable ?? 0,
    unpaidTrialCount: row?.unpaid_trial_count ?? 0,
    hourlyCount: row?.hourly_count ?? 0,
    avgHourly: row?.avg_hourly ?? null,
    minHourlyCasual: row?.min_hourly_casual ?? null,
    minHourlyOther: row?.min_hourly_other ?? null,
    lastReviewAt: row?.last_review_at ?? null,
    totalCount: row?.total_count ?? row?.review_count ?? 0,
    windowed: row?.windowed ?? false,
    paidOnTimeYes: row?.paid_on_time_yes ?? 0,
    paidOnTimeAnswered: row?.paid_on_time_answered ?? 0,
    superYes: row?.super_yes ?? 0,
    superAnswered: row?.super_answered ?? 0,
    accommodationYes: row?.accommodation_yes ?? 0,
    accommodationAnswered: row?.accommodation_answered ?? 0,
    avgAccommodationCost: row?.avg_accommodation_cost ?? null,
    accommodationDeductedCount: row?.accommodation_deducted_count ?? 0,
  };
}

/** Puntaje general: promedio de pay, conditions y treatment (accommodation es opcional). */
export function overallScore(
  s: Pick<ReviewStats, "reviewCount" | "avgPay" | "avgConditions" | "avgTreatment">,
): number | null {
  if (s.reviewCount === 0) return null;
  const parts = [s.avgPay, s.avgConditions, s.avgTreatment].filter(
    (v): v is number => v !== null,
  );
  if (parts.length === 0) return null;
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 10) / 10;
}

/** "4.3" */
export function formatScore(score: number): string {
  return score.toFixed(1);
}

/**
 * Al menos una reseña publicada por hora reporta menos que el mínimo de su
 * tipo de contrato (casual vs. FT/PT; sin dato → mínimo base).
 */
export function belowMinimumWage(s: ReviewStats): boolean {
  return (
    (s.minHourlyCasual !== null && s.minHourlyCasual < MINIMUM_WAGE.casual) ||
    (s.minHourlyOther !== null && s.minHourlyOther < MINIMUM_WAGE.base)
  );
}

export type FactTile = {
  key:
    | "pay"
    | "88_days"
    | "payslip"
    | "unpaid_trial"
    | "paid_on_time"
    | "super"
    | "accommodation"
    | "rent_deducted";
  label: string;
  value: string;
  tone: "good" | "bad" | "neutral";
};

const ofTotal = (count: number, total: number) => `${count} of ${total}`;

/**
 * Hechos con mayoría estricta: si la mayoría reporta lo bueno, se muestra lo
 * bueno; si no (empate incluido), lo malo con su propio conteo. Así el label
 * siempre describe lo que cuenta el número.
 */
function majorityFact(
  key: FactTile["key"],
  good: string,
  bad: string,
  goodCount: number,
  total: number,
): FactTile {
  return goodCount * 2 > total
    ? { key, label: good, value: ofTotal(goodCount, total), tone: "good" }
    : { key, label: bad, value: ofTotal(total - goodCount, total), tone: "bad" };
}

/** Los 4 tiles de la ficha (mockup "Business page"). */
export function factTiles(s: ReviewStats): FactTile[] {
  const n = s.reviewCount;
  const pay: FactTile =
    s.avgHourly !== null
      ? {
          key: "pay",
          label: "Avg. reported pay",
          value: hourlyRate(s.avgHourly),
          tone: "neutral",
        }
      : { key: "pay", label: "Reported pay", value: "Piece rate", tone: "neutral" };

  const days88: FactTile =
    s.counts88Applicable === 0
      ? {
          key: "88_days",
          label: "88 days",
          value: "Not applicable",
          tone: "neutral",
        }
      : majorityFact(
          "88_days",
          "Counts for 88 days",
          "Doesn't count for 88 days",
          s.counts88Yes,
          s.counts88Applicable,
        );

  const payslip = majorityFact(
    "payslip",
    "Got payslips",
    "No payslip",
    s.payslipCount,
    n,
  );

  // Cualquier reporte de trial no pago se muestra.
  const trial: FactTile =
    s.unpaidTrialCount > 0
      ? {
          key: "unpaid_trial",
          label: "Unpaid trial",
          value: ofTotal(s.unpaidTrialCount, n),
          tone: "bad",
        }
      : {
          key: "unpaid_trial",
          label: "No unpaid trial",
          value: ofTotal(n, n),
          tone: "good",
        };

  const tiles = [pay, days88, payslip, trial];

  // Hechos del form v2 (Fase 8.9): solo si alguien respondió.
  if (s.paidOnTimeAnswered > 0) {
    tiles.push(
      majorityFact(
        "paid_on_time",
        "Paid on time",
        "Paid late",
        s.paidOnTimeYes,
        s.paidOnTimeAnswered,
      ),
    );
  }
  if (s.superAnswered > 0) {
    tiles.push(
      majorityFact("super", "Super paid", "Super not paid", s.superYes, s.superAnswered),
    );
  }
  if (s.accommodationYes > 0) {
    tiles.push({
      key: "accommodation",
      label:
        s.avgAccommodationCost !== null
          ? `Accommodation · avg ${weekly(s.avgAccommodationCost)}`
          : "Accommodation provided",
      value: ofTotal(s.accommodationYes, s.accommodationAnswered),
      tone: "neutral",
    });
  }
  if (s.accommodationDeductedCount > 0) {
    tiles.push({
      key: "rent_deducted",
      label: "Rent taken from pay",
      value: ofTotal(s.accommodationDeductedCount, s.accommodationYes),
      tone: "bad",
    });
  }
  return tiles;
}

/** "$150/wk" */
export function weekly(amount: number): string {
  return `$${Math.round(amount)}/wk`;
}

/** Descripción con hechos para metadata / compartir. */
export function statsSummary(s: ReviewStats): string {
  const score = overallScore(s);
  if (score === null) return "";
  const parts = [
    `${formatScore(score)}/5 from ${s.reviewCount} ${s.reviewCount === 1 ? "review" : "reviews"}`,
  ];
  if (s.avgHourly !== null) parts.push(`avg. ${hourlyRate(s.avgHourly)}`);
  parts.push(`${s.payslipCount} of ${s.reviewCount} got payslips`);
  if (s.counts88Applicable > 0)
    parts.push(`${s.counts88Yes} of ${s.counts88Applicable} counted for 88 days`);
  return parts.join(" · ");
}

export type TagCount = { value: string; label: string; count: number };

/**
 * Tags más mencionados de un kind (pro/con) sobre reseñas ya filtradas a
 * `published`. Cada reseña cuenta una vez por tag; slugs desconocidos se
 * ignoran. Empates: orden de `REVIEW_TAGS`.
 */
export function topTags(
  tagLists: readonly (readonly string[])[],
  kind: ReviewTagKind,
  limit = 3,
): TagCount[] {
  const counts = new Map<string, number>();
  for (const tags of tagLists) {
    for (const tag of new Set(tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return REVIEW_TAGS.filter((t) => t.kind === kind)
    .map((t) => ({ value: t.value, label: t.label, count: counts.get(t.value) ?? 0 }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count) // estable: conserva el orden de REVIEW_TAGS
    .slice(0, limit);
}
