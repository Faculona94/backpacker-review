import { Check, X } from "lucide-react";
import Link from "next/link";

import {
  EMPLOYMENT_BASES,
  JOB_ROLES,
  PIECE_UNITS,
  REVIEW_TAGS,
  type ReviewTagKind,
} from "@/lib/constants";
import { hourlyRate, monthYear } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Columnas que pinta la tarjeta. Solo públicas (nunca author_id). */
export const PUBLIC_REVIEW_COLUMNS =
  "id, role, employment_type, employment_basis, period_month, period_year, pay_type, hourly_rate, piece_rate, piece_unit, payslip, got_payslip, cash_no_receipt, paid_on_time, super_paid, trial_length, unpaid_trial, counts_88_days, accommodation_provided, accommodation_cost_week, accommodation_deducted, weekly_hours, tags, comment";

/** Solo columnas públicas (nunca author_id). */
export type PublicReview = {
  id: string;
  role: string;
  employment_type: string;
  employment_basis: string | null;
  period_month: number | null;
  period_year: number | null;
  pay_type: string;
  hourly_rate: number | null;
  piece_rate: number | null;
  piece_unit: string | null;
  /** Form v2: yes | sometimes | no. Null en reseñas anteriores (usar got_payslip). */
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
  weekly_hours: number | null;
  tags: string[];
  comment: string | null;
};

type Fact = { label: string; tone: "good" | "bad" | "neutral" };

const roleLabel = new Map<string, string>(
  JOB_ROLES.map((r) => [r.value, r.label]),
);
const basisLabel = new Map<string, string>(
  EMPLOYMENT_BASES.map((b) => [b.value, b.label]),
);
/** Tags de la reseña agrupados por kind, en el orden de `REVIEW_TAGS`. */
function tagGroups(tags: string[]) {
  const mine = new Set(tags);
  const pick = (kind: ReviewTagKind) =>
    REVIEW_TAGS.filter((t) => t.kind === kind && mine.has(t.value));
  return [
    { title: "Pros", tone: "good", tags: pick("pro") },
    { title: "Cons", tone: "bad", tags: pick("con") },
  ] as const;
}

const pieceUnitLabel = new Map<string, string>(
  PIECE_UNITS.map((u) => [u.value, u.label]),
);

/** "$2.50", "$3" */
const money = (v: number) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;

function payFact(r: PublicReview): Fact {
  if (r.pay_type === "hourly" && r.hourly_rate !== null) {
    return { label: hourlyRate(r.hourly_rate), tone: "neutral" };
  }
  if (r.piece_rate !== null && r.piece_unit) {
    const unit = pieceUnitLabel.get(r.piece_unit) ?? "piece";
    return { label: `${money(r.piece_rate)} per ${unit}`, tone: "neutral" };
  }
  return { label: "Piece rate", tone: "neutral" };
}

function payslipFact(r: PublicReview): Fact {
  if (r.payslip === "sometimes") return { label: "Payslips sometimes", tone: "bad" };
  return r.got_payslip
    ? { label: "Payslips", tone: "good" }
    : { label: "No payslip", tone: "bad" };
}

function trialFact(r: PublicReview): Fact | null {
  if (!r.unpaid_trial) return null;
  if (r.trial_length === "few_hours")
    return { label: "Unpaid trial (a few hours)", tone: "bad" };
  if (r.trial_length === "day_or_more")
    return { label: "Unpaid trial (a day or more)", tone: "bad" };
  return { label: "Unpaid trial", tone: "bad" };
}

function accommodationFact(r: PublicReview): Fact | null {
  if (r.accommodation_provided !== true) return null;
  const cost =
    r.accommodation_cost_week !== null
      ? ` ${money(r.accommodation_cost_week)}/wk`
      : "";
  const deducted = r.accommodation_deducted ? ", taken from pay" : "";
  return {
    label: `Accommodation${cost}${deducted}`,
    tone: r.accommodation_deducted ? "bad" : "neutral",
  };
}

function facts(r: PublicReview): Fact[] {
  const out: Fact[] = [payFact(r)];
  const basis = r.employment_basis && basisLabel.get(r.employment_basis);
  if (basis) out.push({ label: basis, tone: "neutral" });
  out.push(payslipFact(r));
  if (r.cash_no_receipt) out.push({ label: "Cash, no receipt", tone: "bad" });
  if (r.paid_on_time === false) out.push({ label: "Paid late", tone: "bad" });
  if (r.super_paid === "no") out.push({ label: "Super not paid", tone: "bad" });
  if (r.super_paid === "yes") out.push({ label: "Super paid", tone: "good" });
  const trial = trialFact(r);
  if (trial) out.push(trial);
  if (r.counts_88_days === "yes")
    out.push({ label: "Counts for 88 days", tone: "good" });
  if (r.counts_88_days === "no")
    out.push({ label: "Doesn't count for 88 days", tone: "bad" });
  const housing = accommodationFact(r);
  if (housing) out.push(housing);
  if (r.weekly_hours)
    out.push({ label: `~${r.weekly_hours} h/week`, tone: "neutral" });
  return out;
}

function FactChip({ fact }: { fact: Fact }) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        fact.tone === "good" && "bg-good-soft text-good",
        fact.tone === "bad" && "bg-bad-soft text-bad",
        fact.tone === "neutral" && "bg-secondary text-secondary-foreground",
      )}
    >
      {fact.tone === "good" && (
        <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
      )}
      {fact.tone === "bad" && (
        <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
      )}
      {fact.label}
    </li>
  );
}

export function ReviewCard({
  review,
  showReportLink = true,
}: {
  review: PublicReview;
  showReportLink?: boolean;
}) {
  const isCurrent = review.employment_type === "current";
  return (
    <article className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          {roleLabel.get(review.role) ?? "Other"}
        </h3>
        {isCurrent ? (
          <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background">
            Current employee
          </span>
        ) : (
          review.period_month &&
          review.period_year && (
            <span className="text-xs font-medium text-muted-foreground">
              {monthYear(review.period_month, review.period_year)}
            </span>
          )
        )}
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label="Reported facts">
        {facts(review).map((f) => (
          <FactChip key={f.label} fact={f} />
        ))}
      </ul>
      {tagGroups(review.tags).map(
        (g) =>
          g.tags.length > 0 && (
            <div key={g.title} className="flex flex-col gap-1">
              <h4 className="text-xs font-semibold text-muted-foreground">
                {g.title}
              </h4>
              <ul className="flex flex-wrap gap-1.5" aria-label={g.title}>
                {g.tags.map((t) => (
                  <FactChip key={t.value} fact={{ label: t.label, tone: g.tone }} />
                ))}
              </ul>
            </div>
          ),
      )}
      {review.comment && (
        <p className="text-sm leading-5 whitespace-pre-line">
          {review.comment}
        </p>
      )}
      {showReportLink && (
        <Link
          href={`/report?review=${review.id}`}
          className="flex min-h-8 items-center self-start text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          Report this review
        </Link>
      )}
    </article>
  );
}
