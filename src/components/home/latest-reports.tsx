import { Check, X } from "lucide-react";
import Link from "next/link";

import { TrackedLink } from "@/components/analytics/tracked-link";
import { JOB_ROLES } from "@/lib/constants";
import { reportChips, reportedAgo, type ReportFactsInput } from "@/lib/report-facts";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** 3 en mobile; la 4ª solo completa la grilla de 2 columnas en desktop. */
const LIMIT = 4;

type LatestReport = ReportFactsInput & {
  id: string;
  role: string;
  created_at: string;
  businesses: {
    slug: string;
    name: string;
    locality: string | null;
    region: string | null;
  } | null;
};

const roleLabel = new Map<string, string>(JOB_ROLES.map((r) => [r.value, r.label]));

/** Últimas reseñas publicadas (RLS: el público solo lee `published`). */
export async function LatestReports() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(
      "id, role, pay_type, hourly_rate, employment_basis, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, created_at, businesses!inner(slug, name, locality, region)",
    )
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(LIMIT)
    .returns<LatestReport[]>();

  const reports = (data ?? []).filter((r) => r.businesses !== null);
  // Sin reseñas no mostramos una caja vacía.
  if (reports.length === 0) return null;

  return (
    <section aria-labelledby="latest-heading" className="flex flex-col gap-3 lg:gap-4">
      <div className="flex items-baseline justify-between">
        <h2 id="latest-heading" className="text-lg leading-6 font-bold lg:text-2xl lg:leading-[30px]">
          Latest reports
        </h2>
        <Link
          href="/map?reviewed=1"
          className="text-sm font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          See all
        </Link>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {reports.map((r, i) => (
          <li key={r.id} className={cn(i === LIMIT - 1 && "max-lg:hidden")}>
            <ReportCard report={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportCard({ report: r }: { report: LatestReport }) {
  const b = r.businesses!;
  const place = [b.locality, b.region].filter(Boolean).join(" ");
  const meta = [roleLabel.get(r.role), place].filter(Boolean).join(" · ");
  const hourly = r.pay_type === "hourly" && r.hourly_rate !== null;

  return (
    <TrackedLink
      href={`/b/${b.slug}`}
      event="home_feed_click"
      properties={{ slug: b.slug }}
      className="flex h-full min-h-[148px] flex-col gap-2.5 rounded-2xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:p-[18px]"
    >
      <div className="flex justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base leading-[22px] font-bold">{b.name}</span>
          <span className="text-xs font-medium text-muted-foreground">{meta}</span>
        </div>
        <span className="flex shrink-0 flex-col items-end">
          <span className="text-xl leading-6 font-extrabold">
            {hourly ? `$${r.hourly_rate!.toFixed(2)}` : "—"}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {hourly ? "per hour" : "piece rate"}
          </span>
        </span>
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
      <span className="mt-auto text-xs font-medium text-muted-foreground">
        {reportedAgo(r.created_at)}
      </span>
    </TrackedLink>
  );
}
