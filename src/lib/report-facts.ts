import { MINIMUM_WAGE } from "@/lib/constants";

/** Campos públicos de una reseña que alcanzan para las tarjetas de la home. */
export type ReportFactsInput = {
  pay_type: string;
  hourly_rate: number | null;
  employment_basis: string | null;
  got_payslip: boolean;
  cash_no_receipt: boolean;
  unpaid_trial: boolean;
  counts_88_days: string;
};

export type ReportChip = { label: string; tone: "good" | "bad" };

const MAX_CHIPS = 3;

/** Paga por hora debajo del mínimo que corresponde al tipo de contrato. */
export function isBelowMinimum(r: ReportFactsInput): boolean {
  if (r.pay_type !== "hourly" || r.hourly_rate === null) return false;
  const min =
    r.employment_basis === "casual" ? MINIMUM_WAGE.casual : MINIMUM_WAGE.base;
  return r.hourly_rate < min;
}

/**
 * Hasta 3 hechos para la tarjeta compacta, en orden de prioridad:
 * lo negativo primero (es lo que más le sirve saber al lector).
 */
export function reportChips(r: ReportFactsInput): ReportChip[] {
  const all: (ReportChip | null)[] = [
    isBelowMinimum(r) ? { label: "Below minimum wage", tone: "bad" } : null,
    r.unpaid_trial ? { label: "Unpaid trial", tone: "bad" } : null,
    r.cash_no_receipt ? { label: "Paid cash, no receipt", tone: "bad" } : null,
    r.got_payslip
      ? { label: "Payslip provided", tone: "good" }
      : { label: "No payslip", tone: "bad" },
    r.counts_88_days === "yes"
      ? { label: "Counts for 88 days", tone: "good" }
      : null,
  ];
  return all.filter((c): c is ReportChip => c !== null).slice(0, MAX_CHIPS);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Reported today", "Reported 3 days ago", "Reported 2 weeks ago"… */
export function reportedAgo(iso: string, now: Date = new Date()): string {
  const days = Math.max(
    0,
    Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS),
  );
  if (days === 0) return "Reported today";
  if (days === 1) return "Reported yesterday";
  if (days < 7) return `Reported ${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (days < 30) return `Reported ${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12)
    return `Reported ${months} ${months === 1 ? "month" : "months"} ago`;
  return "Reported over a year ago";
}
