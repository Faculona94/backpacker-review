import { ChevronLeft, MapPin, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";

import {
  ReviewCard,
  type PublicReview,
} from "@/components/business/review-card";
import { Button } from "@/components/ui/button";
import { placeMeta } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Params = Promise<{ slug: string }>;

const getBusiness = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("id, slug, name, address, locality, region, category, source")
    .eq("slug", slug)
    .maybeSingle();
  return data;
});

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const business = await getBusiness((await params).slug);
  if (!business) return { title: "Business not found · BackpackerReview" };
  const place = [business.locality, business.region].filter(Boolean).join(" ");
  return {
    title: `${business.name}${place ? ` (${place})` : ""} · BackpackerReview`,
    description: `Pay, payslips, unpaid trials and 88 days at ${business.name}, as reported by backpackers.`,
  };
}

export default function BusinessPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <BusinessContent params={params} />
    </Suspense>
  );
}

async function BusinessContent({ params }: { params: Params }) {
  const { slug } = await params;
  const business = await getBusiness(slug);
  if (!business) notFound();

  const supabase = await createClient();
  const { data: reviews } = await supabase
    .from("reviews")
    .select(
      "id, role, employment_type, period_month, period_year, pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours, tags, comment, created_at",
    )
    .eq("business_id", business.id)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .returns<PublicReview[]>();

  const list = reviews ?? [];

  return (
    <article className="flex flex-col gap-6">
      <Button
        asChild
        variant="outline"
        size="icon"
        className="self-start"
        aria-label="Back to search"
      >
        <Link href="/">
          <ChevronLeft strokeWidth={1.75} className="size-5" />
        </Link>
      </Button>

      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
          {placeMeta(business)}
        </p>
        <h1 className="text-2xl leading-[30px] font-bold">{business.name}</h1>
        {business.address && (
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin strokeWidth={1.75} className="size-4" aria-hidden="true" />
            {business.address}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {list.length === 0
            ? "No reviews yet"
            : `${list.length} ${list.length === 1 ? "review" : "reviews"}`}
        </p>
      </header>

      <section
        className="flex flex-col gap-3"
        aria-labelledby="reviews-heading"
      >
        <div className="flex items-center justify-between">
          <h2 id="reviews-heading" className="text-lg leading-6 font-bold">
            Reviews
          </h2>
          {list.length > 1 && (
            <span className="text-sm font-semibold text-muted-foreground">
              Newest first
            </span>
          )}
        </div>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-semibold">
              No one has reported on this workplace yet.
            </p>
            <p className="text-sm text-muted-foreground">
              Worked here? Share the pay and conditions to help the next
              backpacker.
            </p>
          </div>
        ) : (
          list.map((review) => <ReviewCard key={review.id} review={review} />)
        )}
      </section>

      <Button asChild size="lg" className="h-[52px] w-full">
        <Link href={`/b/${business.slug}/review`}>
          <Plus strokeWidth={2} className="size-5" />
          Write a review
        </Link>
      </Button>

      {business.source === "fsq" && (
        <p className="text-xs text-muted-foreground">
          Place data © Foursquare (Apache 2.0)
        </p>
      )}
    </article>
  );
}
