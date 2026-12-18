import { LEGIT_FLAGS, type LegitFlag } from "@/lib/constants";
import { isBelowMinimum, type ReportFactsInput } from "@/lib/report-facts";

export const LEGIT_LEVELS = ["ok", "ask", "high_risk"] as const;
export type LegitLevel = (typeof LEGIT_LEVELS)[number];

/** Con esta cantidad de flags medios el resultado ya es "High risk". */
const MEDIUM_FLAGS_FOR_HIGH_RISK = 3;

const SEVERITY = new Map<LegitFlag, "high" | "medium">(
  LEGIT_FLAGS.map((f) => [f.value, f.severity]),
);

/**
 * Nivel según los flags marcados: cualquier flag grave o 3 medios → "High
 * risk"; 1–2 medios → "Ask before you go"; ninguno → "Looks OK".
 */
export function legitLevel(flags: Iterable<LegitFlag>): LegitLevel {
  let medium = 0;
  for (const flag of new Set(flags)) {
    if (SEVERITY.get(flag) === "high") return "high_risk";
    medium += 1;
  }
  if (medium >= MEDIUM_FLAGS_FOR_HIGH_RISK) return "high_risk";
  return medium > 0 ? "ask" : "ok";
}

/** Campos públicos de una reseña publicada que alcanzan para cruzar flags. */
export type LegitReviewInput = ReportFactsInput & { tags: string[] };

const REPORTED_BY: Partial<Record<LegitFlag, (r: LegitReviewInput) => boolean>> = {
  cash_no_payslip: (r) => r.cash_no_receipt || !r.got_payslip,
  below_minimum: isBelowMinimum,
  unpaid_trial: (r) => r.unpaid_trial,
  rent_deducted: (r) => r.tags.includes("rent_deducted_from_pay"),
  no_88_days_proof: (r) => r.counts_88_days === "no",
};

/**
 * Cuántas reseñas publicadas reportan cada flag. Solo aparecen los flags con
 * al menos un reporte; los que no se pueden cruzar con reseñas nunca aparecen.
 */
export function reportedFlags(
  reviews: readonly LegitReviewInput[],
): Partial<Record<LegitFlag, number>> {
  const counts: Partial<Record<LegitFlag, number>> = {};
  for (const [flag, test] of Object.entries(REPORTED_BY) as [
    LegitFlag,
    (r: LegitReviewInput) => boolean,
  ][]) {
    const n = reviews.filter(test).length;
    if (n > 0) counts[flag] = n;
  }
  return counts;
}

/** "1 report: unpaid trial", "2 reports: cash only or no payslip". */
export function reportBadge(flag: LegitFlag, count: number): string {
  const def = LEGIT_FLAGS.find((f) => f.value === flag);
  const what = def && "reportedAs" in def ? `: ${def.reportedAs}` : "";
  return `${count} ${count === 1 ? "report" : "reports"}${what}`;
}
