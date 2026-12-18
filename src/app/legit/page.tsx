import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BusinessSearch } from "@/components/business/business-search";
import { LegitChecklist } from "@/components/tools/legit-checklist";
import { PageSpinner } from "@/components/ui/spinner";
import { HIDDEN_OPEN_STATUS_FILTER } from "@/lib/constants";
import { placeMeta } from "@/lib/format";
import { reportedFlags, type LegitReviewInput } from "@/lib/legit";
import { SITE_NAME } from "@/lib/site";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = {
  title: `Is it legit? Red flags before you take a job · ${SITE_NAME}`,
  description:
    "Placement fees, cash only, unpaid trials, rent taken from pay: check a job in Australia for red flags, see what other backpackers reported and what to ask the employer.",
  alternates: { canonical: "/legit" },
};

type SearchParams = Promise<{ b?: string | string[] }>;

const linkClass =
  "font-semibold text-brand-strong underline-offset-4 hover:underline";

export default function LegitPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Is it legit?</h1>
        <p className="text-base text-muted-foreground">
          Red flags to check before you start a job, and what to ask.
        </p>
      </div>
      <Suspense fallback={<PageSpinner />}>
        <LegitContent searchParams={searchParams} />
      </Suspense>
      <p className="text-xs text-muted-foreground">
        General info, not legal advice. Fair Work Infoline: 13 13 94.
      </p>
    </section>
  );
}

/** Negocio buscado (`?b=<slug>`) + hechos de sus reseñas publicadas. */
async function getWorkplace(slug: string) {
  const supabase = createPublicClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug, name, locality, region, category")
    .eq("slug", slug)
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  if (!business) return null;
  const { data: reviews } = await supabase
    .from("reviews")
    .select(
      "pay_type, hourly_rate, employment_basis, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, tags",
    )
    .eq("business_id", business.id)
    .eq("status", "published")
    .returns<LegitReviewInput[]>();
  return { business, reviews: reviews ?? [] };
}

async function LegitContent({ searchParams }: { searchParams: SearchParams }) {
  const { b } = await searchParams;
  const slug = typeof b === "string" && b.length > 0 ? b : null;
  const workplace = slug ? await getWorkplace(slug) : null;
  const reported = workplace ? reportedFlags(workplace.reviews) : {};

  return (
    <>
      {workplace ? (
        <WorkplaceCard
          business={workplace.business}
          reviewCount={workplace.reviews.length}
          reportedCount={Object.keys(reported).length}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">
            Know the workplace? See what others reported
          </h2>
          <BusinessSearch target="legit" />
          {slug && (
            <p className="text-sm text-muted-foreground">
              We couldn&apos;t find that workplace. Try searching for it.
            </p>
          )}
        </div>
      )}
      <LegitChecklist
        key={workplace?.business.slug ?? ""}
        reported={reported}
        sharePath={
          workplace
            ? `/legit?b=${encodeURIComponent(workplace.business.slug)}`
            : "/legit"
        }
      />
    </>
  );
}

function WorkplaceCard({
  business,
  reviewCount,
  reportedCount,
}: {
  business: {
    slug: string;
    name: string;
    locality: string | null;
    region: string | null;
    category: string | null;
  };
  reviewCount: number;
  reportedCount: number;
}) {
  const summary =
    reviewCount === 0
      ? "No reports yet."
      : reportedCount === 0
        ? `${reviewCount} ${reviewCount === 1 ? "report" : "reports"}, none with these red flags.`
        : `${reviewCount} ${reviewCount === 1 ? "report" : "reports"}. Red flags others reported are ticked below.`;
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
      <span className="text-base font-bold">{business.name}</span>
      <span className="text-xs font-medium text-muted-foreground">
        {placeMeta(business)}
      </span>
      <span className="mt-1 text-sm">{summary}</span>
      <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {reviewCount > 0 ? (
          <Link href={`/b/${business.slug}`} className={linkClass}>
            See all reports
          </Link>
        ) : (
          <Link href={`/b/${business.slug}/review`} className={linkClass}>
            Worked there? Add a report
          </Link>
        )}
        <Link href="/legit" className={linkClass}>
          Check another workplace
        </Link>
      </span>
    </div>
  );
}
