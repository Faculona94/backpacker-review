import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { TrackEvent } from "@/components/analytics/track-event";
import { ReviewForm } from "@/components/review/review-form";
import { Button } from "@/components/ui/button";
import { PageSpinner } from "@/components/ui/spinner";
import { getUserId } from "@/lib/auth";
import { HIDDEN_OPEN_STATUS_FILTER } from "@/lib/constants";
import { reasonMessages } from "@/lib/moderation";
import { reviewMode } from "@/lib/review-rules";
import { createClient } from "@/lib/supabase/server";

import { findQuarterReview } from "./existing";
import { toFormValues } from "./schema";

export const metadata: Metadata = {
  title: "Leave a review · BackpackerReview",
  robots: { index: false },
};

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ReviewPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ReviewContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * El form se completa sin sesión (Fase 8.9): el login se pide al publicar y
 * vuelve acá con `?publish=1` para retomar el borrador en el último paso.
 */
async function ReviewContent({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug, name, category")
    .eq("slug", slug)
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  if (!business) notFound();

  const userId = await getUserId();
  const existing = userId
    ? (await findQuarterReview(userId, business.id)).review
    : null;
  const mode = reviewMode(existing);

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
            {mode === "edit" ? "Editing your review of" : "Reviewing"}
          </span>
          <h1 className="text-base font-bold">{business.name}</h1>
        </div>
      </div>

      {mode === "blocked" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold">
            Your review of this place this quarter was taken down.
          </p>
          <p className="text-sm text-muted-foreground">
            You can leave a new one next quarter.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/my-reviews">Go to My reviews</Link>
          </Button>
        </div>
      ) : (
        <>
          <TrackEvent
            event="start_review"
            properties={{ slug: business.slug, editing: mode === "edit" }}
          />
          <ReviewForm
            business={{ slug: business.slug, name: business.name }}
            isHostel={/hostel/i.test(business.category ?? "")}
            signedIn={userId !== null}
            resume={query.publish === "1"}
            initial={existing ? toFormValues(existing) : null}
            heldMessages={
              existing?.status === "held"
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
