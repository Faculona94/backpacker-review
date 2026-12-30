import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { MyTabs } from "@/components/layout/my-tabs";
import { DeleteReviewButton } from "@/components/review/delete-review-button";
import { Button } from "@/components/ui/button";
import { PageSpinner } from "@/components/ui/spinner";
import { requireUser } from "@/lib/auth";
import { JOB_ROLES, type ReviewStatus } from "@/lib/constants";
import { isAuthorDeleted, reasonMessages } from "@/lib/moderation";
import { quarterStart } from "@/lib/review-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "My reviews · BackpackerReview",
  robots: { index: false },
};

const roleLabel = new Map<string, string>(
  JOB_ROLES.map((r) => [r.value, r.label]),
);

const STATUS: Record<
  ReviewStatus,
  { label: string; tone: "good" | "bad" | "neutral"; note?: string }
> = {
  published: { label: "Published", tone: "good" },
  held: { label: "Being checked", tone: "neutral" },
  hidden: {
    label: "Hidden",
    tone: "bad",
    note: "Hidden while we look into reports about it.",
  },
  removed: {
    label: "Removed",
    tone: "bad",
    note: "This review is no longer shown.",
  },
};

const dateFormat = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Australia/Sydney",
});

export default function MyReviewsPage() {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <MyTabs active="/my-reviews" />
      <h1 className="text-2xl leading-[30px] font-bold">My reviews</h1>
      <Suspense fallback={<PageSpinner />}>
        <MyReviewsList />
      </Suspense>
    </section>
  );
}

async function MyReviewsList() {
  const userId = await requireUser("/my-reviews");

  // moderation_reason no se expone por la API pública: cliente admin + filtro por autor.
  const { data } = await createAdminClient()
    .from("reviews")
    .select(
      "id, role, status, moderation_reason, created_at, quarter, businesses (slug, name)",
    )
    .eq("author_id", userId)
    .order("created_at", { ascending: false });
  // Las que borró el autor ya no se listan.
  const reviews = (data ?? []).filter(
    (r) => !isAuthorDeleted(r.moderation_reason),
  );
  // 1 reseña por negocio por trimestre: la del trimestre actual se puede editar.
  const thisQuarter = quarterStart(new Date());

  if (reviews.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold">
          You haven&apos;t written any reviews yet.
        </p>
        <p className="text-sm text-muted-foreground">
          Find a place you&apos;ve worked at and share the pay and conditions.
        </p>
        <Button asChild className="w-full">
          <Link href="/">Find a business</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {reviews.map((r) => {
        const status = STATUS[r.status as ReviewStatus] ?? STATUS.held;
        const messages =
          r.status === "held" ? reasonMessages(r.moderation_reason) : [];
        return (
          <li
            key={r.id}
            className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                {r.businesses ? (
                  <Link
                    href={`/b/${r.businesses.slug}`}
                    className="text-sm font-bold hover:underline"
                  >
                    {r.businesses.name}
                  </Link>
                ) : (
                  // Negocio cerrado (soft delete): RLS no lo devuelve.
                  <span className="text-sm font-bold">
                    This place is no longer listed
                  </span>
                )}
                <span className="text-xs font-medium text-muted-foreground">
                  {roleLabel.get(r.role) ?? "Other"} ·{" "}
                  {dateFormat.format(new Date(r.created_at))}
                </span>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                  status.tone === "good" && "bg-good-soft text-good",
                  status.tone === "bad" && "bg-bad-soft text-bad",
                  status.tone === "neutral" &&
                    "bg-secondary text-secondary-foreground",
                )}
              >
                {status.label}
              </span>
            </div>

            {r.status === "held" && (
              <>
                <div className="text-sm">
                  <p className="font-semibold">
                    Your review will be checked before it&apos;s published.
                  </p>
                  {messages.length > 0 && (
                    <ul className="list-disc pl-5 text-muted-foreground">
                      {messages.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
            {r.businesses &&
              (r.status === "held" || r.status === "published") &&
              r.quarter === thisQuarter && (
                <Button asChild variant="outline" className="w-full">
                  <Link href={`/b/${r.businesses.slug}/review`}>Edit</Link>
                </Button>
              )}
            {status.note && (
              <p className="text-sm text-muted-foreground">{status.note}</p>
            )}
            {r.status !== "removed" && <DeleteReviewButton reviewId={r.id} />}
          </li>
        );
      })}
    </ul>
  );
}
