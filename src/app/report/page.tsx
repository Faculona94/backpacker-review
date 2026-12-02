import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";

import { ReviewCard } from "@/components/business/review-card";
import { ReportForm } from "@/components/report/report-form";
import { Button } from "@/components/ui/button";
import { PageSpinner } from "@/components/ui/spinner";
import { getUserId } from "@/lib/auth";
import { REPORT_AUTO_REMOVE_DAYS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Report a review · BackpackerReview",
  description:
    "Tell us about a review that is inaccurate, identifies a person or breaks our terms.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ReportPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Report a review</h1>
        <p className="text-base text-muted-foreground">
          Reviews describe pay and working conditions. If one is inaccurate,
          names or identifies a person, or breaks our{" "}
          <Link href="/terms" className="font-semibold text-brand-strong">
            terms
          </Link>
          , let us know.
        </p>
      </div>
      <Suspense fallback={<PageSpinner />}>
        <ReportContent searchParams={searchParams} />
      </Suspense>
      <HowItWorks />
    </section>
  );
}

async function ReportContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const reviewId = z.uuid().safeParse(params.review);
  if (!reviewId.success) return <NoReviewSelected />;

  // RLS: solo reseñas publicadas.
  const supabase = await createClient();
  const { data: review } = await supabase
    .from("reviews")
    .select(
      "id, role, employment_type, employment_basis, period_month, period_year, pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours, tags, comment, businesses (slug, name)",
    )
    .eq("id", reviewId.data)
    .eq("status", "published")
    .maybeSingle();

  if (!review) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
        <p className="font-semibold">This review isn&apos;t available.</p>
        <p className="text-muted-foreground">
          It may already be hidden while we look into reports about it, or it
          has been removed.
        </p>
      </div>
    );
  }

  const business = review.businesses;
  const userId = await getUserId();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {business && (
          <p className="text-sm font-semibold">
            Review of{" "}
            <Link
              href={`/b/${business.slug}`}
              className="text-brand-strong hover:underline"
            >
              {business.name}
            </Link>
          </p>
        )}
        <ReviewCard review={review} showReportLink={false} />
      </div>
      {userId ? (
        <ReportForm reviewId={review.id} businessSlug={business?.slug ?? null} />
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm">
            Log in to send a report. It only takes a minute with Google or an
            email link, and your details are never shown.
          </p>
          <Button asChild className="w-full">
            <Link
              href={`/login?next=${encodeURIComponent(`/report?review=${review.id}`)}`}
            >
              Log in to report
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function NoReviewSelected() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
      <p className="font-semibold">Find the review you want to report</p>
      <ol className="list-decimal pl-5 text-muted-foreground">
        <li>Search for the business and open its page.</li>
        <li>
          Under the review, tap <strong>Report this review</strong>.
        </li>
      </ol>
      <Button asChild className="w-full">
        <Link href="/">Search businesses</Link>
      </Button>
    </div>
  );
}

function HowItWorks() {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <h2 className="text-base font-bold">What happens next</h2>
      <ul className="list-disc pl-5 text-muted-foreground">
        <li>We check every report.</li>
        <li>
          A review reported by two different people is hidden straight away
          while we check it.
        </li>
        <li>
          If a report isn&apos;t resolved within {REPORT_AUTO_REMOVE_DAYS} days,
          the review is taken down.
        </li>
      </ul>
    </div>
  );
}
