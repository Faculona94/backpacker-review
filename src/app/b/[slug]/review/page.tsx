import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { TrackEvent } from "@/components/analytics/track-event";
import {
  ReviewForm,
  type ReviewFormValues,
} from "@/components/review/review-form";
import { Button } from "@/components/ui/button";
import { PageSpinner } from "@/components/ui/spinner";
import { requireUser } from "@/lib/auth";
import { HIDDEN_OPEN_STATUS_FILTER } from "@/lib/constants";
import { reasonMessages } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Leave a review · BackpackerReview",
  robots: { index: false },
};

type Params = Promise<{ slug: string }>;

export default function ReviewPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ReviewContent params={params} />
    </Suspense>
  );
}

async function ReviewContent({ params }: { params: Params }) {
  const { slug } = await params;
  const userId = await requireUser(`/b/${slug}/review`);

  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug, name")
    .eq("slug", slug)
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  if (!business) notFound();

  // moderation_reason no se expone por la API pública: se lee con el cliente
  // admin, filtrando por el autor.
  const { data: existing } = await createAdminClient()
    .from("reviews")
    .select(
      "role, employment_type, employment_basis, period_month, period_year, pay_type, hourly_rate, weekly_hours, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, rating_pay, rating_conditions, rating_treatment, rating_accommodation, tags, comment, status, moderation_reason",
    )
    .eq("author_id", userId)
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button
          asChild
          variant="outline"
          size="icon"
          aria-label={`Close and go back to ${business.name}`}
        >
          <Link href={`/b/${business.slug}`}>
            <X strokeWidth={1.75} className="size-5" />
          </Link>
        </Button>
        <div className="flex flex-col">
          <span className="text-xs font-medium text-muted-foreground">
            Reviewing
          </span>
          <h1 className="text-base font-bold">{business.name}</h1>
        </div>
      </div>

      {existing && existing.status !== "held" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold">
            You&apos;ve already reviewed this place.
          </p>
          <p className="text-sm text-muted-foreground">
            You can leave one review per business.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/my-reviews">Go to My reviews</Link>
          </Button>
        </div>
      ) : (
        <>
          <TrackEvent
            event="start_review"
            properties={{ slug: business.slug, editing: existing !== null }}
          />
          <ReviewForm
            business={{ slug: business.slug, name: business.name }}
            initial={existing ? toFormValues(existing) : null}
            heldMessages={
              existing
                ? withFallback(reasonMessages(existing.moderation_reason))
                : null
            }
            currentYear={new Date().getFullYear()}
          />
        </>
      )}
    </section>
  );
}

const withFallback = (messages: string[]) =>
  messages.length > 0 ? messages : ["We're taking a closer look at it."];

const str = (v: number | null) => (v === null ? "" : String(v));
const yesNo = (v: boolean) => (v ? "yes" : "no");

function toFormValues(r: {
  role: string;
  employment_type: string;
  employment_basis: string | null;
  period_month: number | null;
  period_year: number | null;
  pay_type: string;
  hourly_rate: number | null;
  weekly_hours: number | null;
  got_payslip: boolean;
  cash_no_receipt: boolean;
  unpaid_trial: boolean;
  counts_88_days: string;
  rating_pay: number;
  rating_conditions: number;
  rating_treatment: number;
  rating_accommodation: number | null;
  tags: string[];
  comment: string | null;
}): ReviewFormValues {
  return {
    role: r.role,
    employment_type: r.employment_type,
    employment_basis: r.employment_basis ?? "",
    period_month: str(r.period_month),
    period_year: str(r.period_year),
    pay_type: r.pay_type,
    hourly_rate: str(r.hourly_rate),
    weekly_hours: str(r.weekly_hours),
    got_payslip: yesNo(r.got_payslip),
    cash_no_receipt: yesNo(r.cash_no_receipt),
    unpaid_trial: yesNo(r.unpaid_trial),
    counts_88_days: r.counts_88_days,
    rating_pay: String(r.rating_pay),
    rating_conditions: String(r.rating_conditions),
    rating_treatment: String(r.rating_treatment),
    rating_accommodation: str(r.rating_accommodation),
    tags: r.tags,
    comment: r.comment ?? "",
  };
}
