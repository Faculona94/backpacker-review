import { Check, X } from "lucide-react";
import { Suspense } from "react";

import { TrackedLink } from "@/components/analytics/tracked-link";
import { JOB_ROLES } from "@/lib/constants";
import { hourlyRate } from "@/lib/format";
import { reportChips, reportedAgo, type ReportFactsInput } from "@/lib/report-facts";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { cn } from "@/lib/utils";

const LIMIT = 3;

type LatestReport = ReportFactsInput & {
  id: string;
  role: string;
  created_at: string;
  businesses: {
    slug: string;
    name: string;
    locality: string | null;
    region: string | null;
  };
};

const roleLabel = new Map<string, string>(JOB_ROLES.map((r) => [r.value, r.label]));

/** Últimas reseñas `published`. Sin reseñas, el bloque no se muestra. */
export function LatestReports() {
  return (
    <Suspense fallback={null}>
      <LatestReportsList />
    </Suspense>
  );
}

async function LatestReportsList() {
  if (!getSupabaseEnv()) return null;
  // Cliente anon: RLS solo deja leer `published` de negocios visibles.
  const { data } = await createPublicClient()
    .from("reviews")
    .select(
      "id, role, pay_type, hourly_rate, employment_basis, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, created_at, businesses!inner(slug, name, locality, region)",
    )
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(LIMIT)
    .overrideTypes<LatestReport[], { merge: false }>();

  const reports = data ?? [];
  if (reports.length === 0) return null;

  return (
    <section aria-labelledby="latest-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="latest-heading" className="text-lg leading-6 font-bold">
          Latest reports
        </h2>
        <span className="text-xs font-medium text-muted-foreground">
          We&apos;re new. Every report counts.
        </span>
      </div>
      <ul className="flex flex-col gap-3">
        {reports.map((r) => (
          <li key={r.id}>
            <ReportCard report={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportCard({ report: r }: { report: LatestReport }) {
  const b = r.businesses;
  const meta = [roleLabel.get(r.role), b.locality ?? b.region].filter(Boolean).join(" · ");
  const hourly = r.pay_type === "hourly" && r.hourly_rate !== null;

  return (
    <TrackedLink
      href={`/b/${b.slug}`}
      event="home_feed_click"
      properties={{ slug: b.slug }}
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base leading-[22px] font-bold">{b.name}</span>
          <span className="text-xs font-medium text-muted-foreground">{meta}</span>
        </div>
        {hourly ? (
          <span className="flex shrink-0 flex-col items-end">
            <span className="text-xl leading-6 font-extrabold">
              {hourlyRate(Number(r.hourly_rate)).replace("/h", "")}
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">per hour</span>
          </span>
        ) : (
          <span className="shrink-0 text-base leading-6 font-extrabold">Piece rate</span>
        )}
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label="What was reported">
        {reportChips(r).map((chip) => (
          <li
            key={chip.label}
            className={cn(
              "inline-flex h-[26px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold",
              chip.tone === "good" ? "bg-good-soft text-good" : "bg-bad-soft text-bad",
            )}
          >
            {chip.tone === "good" ? (
              <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            ) : (
              <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            )}
            {chip.label}
          </li>
        ))}
      </ul>
      <span className="text-xs font-medium text-muted-foreground">{reportedAgo(r.created_at)}</span>
    </TrackedLink>
  );
}
