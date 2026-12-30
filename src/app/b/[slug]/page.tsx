import { Check, ChevronLeft, MapPin, Plus, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";

import { TrackEvent } from "@/components/analytics/track-event";
import {
  PUBLIC_REVIEW_COLUMNS,
  ReviewCard,
  type PublicReview,
} from "@/components/business/review-card";
import {
  ConfirmedOpen,
  StillOpenQuestion,
} from "@/components/business/open-status";
import { RatingBars, ratingRows } from "@/components/business/rating-bars";
import { ShareButton } from "@/components/business/share-button";
import { PartnerCard } from "@/components/partners/partner-card";
import { Button } from "@/components/ui/button";
import { PageSpinner } from "@/components/ui/spinner";
import {
  belowMinimumWage,
  factTiles,
  formatScore,
  overallScore,
  STATS_COLUMNS,
  statsSummary,
  toStats,
  topTags,
  type FactTile,
  type ReviewStats,
  type TagCount,
} from "@/lib/aggregates";
import { getUserId } from "@/lib/auth";
import {
  HIDDEN_OPEN_STATUS_FILTER,
  MINIMUM_WAGE,
  RATING_LABELS,
  type OpenStatus,
} from "@/lib/constants";
import { hourlyRate, placeMeta } from "@/lib/format";
import { contextualPartners, type VisiblePartner } from "@/lib/partners";
import { SITE_NAME } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

const getBusiness = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select(
      "id, slug, name, address, locality, region, category, source, open_status, last_verified_at",
    )
    .eq("slug", slug)
    // Soft delete (Fase 8.12): cerrados → 404, también para el admin.
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  return data;
});

/** Agregados (solo `published`, ver vista `business_review_stats`). */
const getStats = cache(async (businessId: string): Promise<ReviewStats> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("business_review_stats")
    .select(STATS_COLUMNS)
    .eq("business_id", businessId)
    .maybeSingle();
  return toStats(data);
});

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await getBusiness(slug);
  if (!business) return { title: `Business not found · ${SITE_NAME}` };
  const stats = await getStats(business.id);
  const place = [business.locality, business.region].filter(Boolean).join(" ");
  const title = `${business.name}${place ? ` (${place})` : ""} · ${SITE_NAME}`;
  const summary = statsSummary(stats);
  const description = summary
    ? `Working conditions at ${business.name} reported by backpackers: ${summary}.`
    : `Pay, payslips, unpaid trials and 88 days at ${business.name}, as reported by backpackers.`;
  const url = `/b/${business.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    // Sin reseñas la ficha no aporta: no se indexa hasta la primera publicada.
    robots: stats.totalCount > 0 ? undefined : { index: false, follow: true },
    openGraph: { type: "website", title, description, url, siteName: SITE_NAME },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function BusinessPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSpinner />}>
      <BusinessContent params={params} />
    </Suspense>
  );
}

async function BusinessContent({ params }: { params: Params }) {
  const { slug } = await params;
  const business = await getBusiness(slug);
  if (!business) notFound();

  const supabase = await createClient();
  const userId = await getUserId();
  const [stats, { data: reviews }, { data: myVote }] = await Promise.all([
    getStats(business.id),
    supabase
      .from("reviews")
      .select(
        `${PUBLIC_REVIEW_COLUMNS}, created_at`,
      )
      .eq("business_id", business.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .returns<PublicReview[]>(),
    userId
      ? supabase
          .from("business_checks")
          .select("result")
          .eq("business_id", business.id)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const openStatus = business.open_status as OpenStatus;
  const myAnswer = myVote ? (myVote.result === "open" ? "yes" : "no") : null;

  const list = reviews ?? [];
  const score = overallScore(stats);
  const summary = statsSummary(stats);
  const partners = contextualPartners({
    category: business.category,
    roles: list.map((r) => r.role),
    counts88: list.map((r) => r.counts_88_days),
  });

  return (
    <article className="flex flex-col gap-6">
      <TrackEvent
        event="view_business"
        properties={{
          slug: business.slug,
          category: business.category,
          region: business.region,
          reviews: stats.reviewCount,
        }}
      />
      <div className="flex items-center justify-between">
        <Button asChild variant="outline" size="icon" aria-label="Back to search">
          <Link href="/">
            <ChevronLeft strokeWidth={1.75} className="size-5" />
          </Link>
        </Button>
        <ShareButton
          title={business.name}
          text={
            summary
              ? `${business.name}: ${summary}`
              : `Working conditions at ${business.name}`
          }
        />
      </div>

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
        {score !== null ? (
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-[32px] leading-[38px] font-extrabold">
              {formatScore(score)}
              <span className="sr-only"> out of 5</span>
            </span>
            <span className="text-sm text-muted-foreground">
              from {reviewsLabel(stats)}
            </span>
          </p>
        ) : stats.reviewCount > 0 ? (
          // Reseñas sin ratings (opcionales desde el form v2): sin puntaje.
          <p className="text-sm text-muted-foreground">
            {reviewsLabel(stats)}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No reviews yet</p>
        )}
        <ConfirmedOpen
          openStatus={openStatus}
          lastVerifiedAt={business.last_verified_at}
        />
      </header>

      {stats.reviewCount > 0 && <Facts stats={stats} />}
      {stats.reviewCount > 0 && <Ratings stats={stats} />}
      <ProsCons tagLists={list.map((r) => r.tags)} />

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

      <UsefulLinks partners={partners} />

      <StillOpenQuestion
        slug={business.slug}
        signedIn={userId !== null}
        myAnswer={myAnswer}
      />

      {business.source === "fsq" && (
        <p className="text-xs text-muted-foreground">
          Place data © Foursquare (Apache 2.0)
        </p>
      )}
    </article>
  );
}

/**
 * "4 reviews" o, si los agregados usan solo los últimos 12 meses,
 * "4 reviews in the last 12 months".
 */
function reviewsLabel(stats: ReviewStats): string {
  const n = stats.reviewCount;
  const label = `${n} ${n === 1 ? "review" : "reviews"}`;
  return stats.windowed && stats.totalCount > n
    ? `${label} in the last 12 months`
    : label;
}

function Facts({ stats }: { stats: ReviewStats }) {
  const below = belowMinimumWage(stats);
  return (
    <section aria-label="What people reported" className="flex flex-col gap-2">
      {below && (
        <div className="flex flex-col gap-1">
          <p className="inline-flex items-center gap-1 self-start rounded-full bg-bad-soft px-2.5 py-1 text-xs font-semibold text-bad">
            <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            Below minimum wage reported
          </p>
          <p className="text-xs text-muted-foreground">
            At least one review reports hourly pay under the Fair Work minimum (
            {hourlyRate(MINIMUM_WAGE.base)}, casual{" "}
            {hourlyRate(MINIMUM_WAGE.casual)}).{" "}
            <Link
              href="/pay"
              className="font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              Check your pay
            </Link>
          </p>
        </div>
      )}
      <ul className="grid grid-cols-2 gap-2">
        {factTiles(stats).map((tile) => (
          <FactTileCard key={tile.key} tile={tile} />
        ))}
      </ul>
    </section>
  );
}

function FactTileCard({ tile }: { tile: FactTile }) {
  return (
    <li
      className={cn(
        "flex flex-col gap-0.5 rounded-2xl p-3.5",
        tile.tone === "good" && "bg-good-soft text-good",
        tile.tone === "bad" && "bg-bad-soft text-bad",
        tile.tone === "neutral" && "border border-border bg-card",
      )}
    >
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs",
          tile.tone === "neutral"
            ? "font-medium text-muted-foreground"
            : "font-semibold",
        )}
      >
        {tile.tone === "good" && (
          <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
        )}
        {tile.tone === "bad" && (
          <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
        )}
        {tile.label}
      </span>
      <span className="text-xl font-extrabold">{tile.value}</span>
    </li>
  );
}

function Ratings({ stats }: { stats: ReviewStats }) {
  const rows = ratingRows([
    { label: RATING_LABELS.pay, value: stats.avgPay },
    { label: RATING_LABELS.conditions, value: stats.avgConditions },
    { label: RATING_LABELS.treatment, value: stats.avgTreatment },
    { label: RATING_LABELS.accommodation, value: stats.avgAccommodation },
  ]);

  return (
    <section aria-labelledby="ratings-heading" className="flex flex-col gap-3">
      <h2 id="ratings-heading" className="text-lg leading-6 font-bold">
        Ratings
      </h2>
      <RatingBars rows={rows} />
    </section>
  );
}

/** Único bloque de links contextuales (oficiales o afiliados), bajo las reseñas. */
function UsefulLinks({ partners }: { partners: VisiblePartner[] }) {
  if (partners.length === 0) return null;
  return (
    <section aria-labelledby="useful-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="useful-heading" className="text-lg leading-6 font-bold">
          Useful for this job
        </h2>
        {partners.some((p) => p.affiliate) && (
          <p className="text-xs text-muted-foreground">
            Affiliate links never affect reviews.{" "}
            <Link
              href="/how-we-make-money"
              className="font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              How we make money
            </Link>
          </p>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {partners.map((partner) => (
          <li key={partner.id}>
            <PartnerCard partner={partner} placement="business" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Top 3 pros y top 3 cons más mencionados (sobre reseñas `published`). */
function ProsCons({ tagLists }: { tagLists: string[][] }) {
  const groups = [
    { title: "Pros", tone: "good", tags: topTags(tagLists, "pro") },
    { title: "Cons", tone: "bad", tags: topTags(tagLists, "con") },
  ] as const;
  if (groups.every((g) => g.tags.length === 0)) return null;

  return (
    <section aria-labelledby="pros-cons-heading" className="flex flex-col gap-3">
      <h2 id="pros-cons-heading" className="text-lg leading-6 font-bold">
        Pros &amp; cons
      </h2>
      {groups.map(
        (g) =>
          g.tags.length > 0 && (
            <div key={g.title} className="flex flex-col gap-1.5">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                {g.title}
              </h3>
              <ul className="flex flex-wrap gap-1.5" aria-label={g.title}>
                {g.tags.map((t) => (
                  <TagCountChip key={t.value} tag={t} tone={g.tone} />
                ))}
              </ul>
            </div>
          ),
      )}
    </section>
  );
}

function TagCountChip({ tag, tone }: { tag: TagCount; tone: "good" | "bad" }) {
  const Icon = tone === "good" ? Check : X;
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "good" ? "bg-good-soft text-good" : "bg-bad-soft text-bad",
      )}
    >
      <Icon strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
      {tag.label} · {tag.count}
      <span className="sr-only">
        {" "}
        {tag.count === 1 ? "review" : "reviews"}
      </span>
    </li>
  );
}
