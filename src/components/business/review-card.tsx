import { Check, X } from "lucide-react";
import Link from "next/link";

import {
  EMPLOYMENT_BASES,
  JOB_ROLES,
  REVIEW_TAGS,
  type ReviewTagKind,
} from "@/lib/constants";
import { hourlyRate, monthYear } from "@/lib/format";
import { cn } from "@/lib/utils";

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
  got_payslip: boolean;
  cash_no_receipt: boolean;
  unpaid_trial: boolean;
  counts_88_days: string;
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

function facts(r: PublicReview): Fact[] {
  const out: Fact[] = [];
  out.push(
    r.pay_type === "hourly" && r.hourly_rate !== null
      ? { label: hourlyRate(r.hourly_rate), tone: "neutral" }
      : { label: "Piece rate", tone: "neutral" },
  );
  const basis = r.employment_basis && basisLabel.get(r.employment_basis);
  if (basis) out.push({ label: basis, tone: "neutral" });
  out.push(
    r.got_payslip
      ? { label: "Payslips", tone: "good" }
      : { label: "No payslip", tone: "bad" },
  );
  if (r.cash_no_receipt) out.push({ label: "Cash, no receipt", tone: "bad" });
  if (r.unpaid_trial) out.push({ label: "Unpaid trial", tone: "bad" });
  if (r.counts_88_days === "yes")
    out.push({ label: "Counts for 88 days", tone: "good" });
  if (r.counts_88_days === "no")
    out.push({ label: "Doesn't count for 88 days", tone: "bad" });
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
