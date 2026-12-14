import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { MyTabs } from "@/components/layout/my-tabs";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteButton } from "@/components/ui/confirm-delete-button";
import { PageSpinner } from "@/components/ui/spinner";
import { SubmitButton } from "@/components/ui/submit-button";
import { requireUser } from "@/lib/auth";
import { LISTING_DURATION_DAYS, type ReviewStatus } from "@/lib/constants";
import { canRenew, isExpired, listingCategoryLabel } from "@/lib/listings";
import { isAuthorDeleted, listingReasonMessages } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

import { deleteListing, renewListing } from "./actions";

export const metadata: Metadata = {
  title: "My listings · BackpackerReview",
  robots: { index: false },
};

// Mismos estados que las reseñas.
const STATUS: Record<
  ReviewStatus,
  { label: string; tone: "good" | "bad" | "neutral"; note?: string }
> = {
  published: { label: "Live", tone: "good" },
  held: { label: "Being checked", tone: "neutral" },
  hidden: {
    label: "Hidden",
    tone: "bad",
    note: "Hidden while we look into reports about it.",
  },
  removed: {
    label: "Removed",
    tone: "bad",
    note: "This listing is no longer shown.",
  },
};

const dateFormat = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  timeZone: "Australia/Sydney",
});

export default function MyListingsPage() {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <MyTabs active="/my-listings" />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">My listings</h1>
        <Button asChild size="sm" variant="outline">
          <Link href="/services">Post a listing</Link>
        </Button>
      </div>
      <Suspense fallback={<PageSpinner />}>
        <MyListingsList />
      </Suspense>
    </section>
  );
}

async function MyListingsList() {
  const userId = await requireUser("/my-listings");

  // owner_id / moderation_reason no se exponen por la API pública: admin + filtro por dueño.
  const { data } = await createAdminClient()
    .from("listings")
    .select("id, title, category, status, moderation_reason, expires_at, created_at")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  const listings = (data ?? []).filter(
    (l) => !isAuthorDeleted(l.moderation_reason),
  );

  if (listings.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-semibold">You don&apos;t have any listings yet.</p>
        <p className="text-sm text-muted-foreground">
          Selling your van, offering a room or lessons? Post it for free for{" "}
          {LISTING_DURATION_DAYS} days.
        </p>
        <Button asChild className="w-full">
          <Link href="/services">Go to Services</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {listings.map((l) => {
        const status = STATUS[l.status as ReviewStatus] ?? STATUS.held;
        const expired = isExpired(l.expires_at);
        const active = l.status === "published" || l.status === "held";
        const messages =
          l.status === "held" ? listingReasonMessages(l.moderation_reason) : [];
        return (
          <li
            key={l.id}
            className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-sm font-bold">{l.title}</span>
                <span className="text-xs font-medium text-muted-foreground">
                  {listingCategoryLabel(l.category)}
                  {active &&
                    (expired
                      ? " · Expired"
                      : ` · Expires ${dateFormat.format(new Date(l.expires_at))}`)}
                </span>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                  status.tone === "good" && !expired && "bg-good-soft text-good",
                  (status.tone === "bad" || (active && expired)) &&
                    "bg-bad-soft text-bad",
                  status.tone === "neutral" &&
                    !expired &&
                    "bg-secondary text-secondary-foreground",
                )}
              >
                {active && expired ? "Expired" : status.label}
              </span>
            </div>

            {l.status === "held" && (
              <div className="text-sm">
                <p className="font-semibold">
                  Your listing will be checked before it&apos;s published.
                </p>
                {messages.length > 0 && (
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {messages.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {status.note && (
              <p className="text-sm text-muted-foreground">{status.note}</p>
            )}

            {active && (
              <div className="grid grid-cols-2 gap-2">
                <Button asChild variant="outline">
                  <Link href={`/my-listings/${l.id}/edit`}>Edit</Link>
                </Button>
                {canRenew(l) && (
                  <form action={renewListing.bind(null, l.id)} className="contents">
                    <SubmitButton>Renew {LISTING_DURATION_DAYS} days</SubmitButton>
                  </form>
                )}
              </div>
            )}
            {l.status !== "removed" && (
              <ConfirmDeleteButton
                action={deleteListing.bind(null, l.id)}
                question="Delete this listing? This can't be undone."
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
