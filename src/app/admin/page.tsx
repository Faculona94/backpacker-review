import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import {
  ReviewCard,
  type PublicReview,
} from "@/components/business/review-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { PageSpinner } from "@/components/ui/spinner";
import { requireAdmin } from "@/lib/auth";
import { REPORT_AUTO_REMOVE_DAYS, REPORT_REASONS } from "@/lib/constants";
import { placeMeta } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

import { curateBusiness, moderateBusiness, moderateReview } from "./actions";

export const metadata: Metadata = {
  title: "Admin · BackpackerReview",
  robots: { index: false },
};

const REVIEW_FIELDS =
  "id, role, employment_type, employment_basis, period_month, period_year, pay_type, hourly_rate, got_payslip, cash_no_receipt, unpaid_trial, counts_88_days, weekly_hours, tags, comment, status, moderation_reason, created_at, businesses (slug, name)";

const DAY_MS = 24 * 60 * 60 * 1000;

const reasonLabel = new Map<string, string>(
  REPORT_REASONS.map((r) => [r.value, r.label]),
);

const dateFormat = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Australia/Sydney",
});

export default function AdminPage() {
  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl leading-[30px] font-bold">Admin</h1>
        <p className="text-sm text-muted-foreground">
          Only reviews that need a decision show up here. Reported reviews are
          removed automatically after {REPORT_AUTO_REMOVE_DAYS} days if
          nobody resolves them.
        </p>
      </div>
      <Suspense fallback={<PageSpinner />}>
        <Queues />
      </Suspense>
    </section>
  );
}

/** Fuera del render: calcula los días que faltan para el auto-remove. */
async function loadQueues() {
  // También lo chequea el layout; acá además hace la página dinámica (cookies),
  // así nunca se prerenderiza con datos de moderación.
  await requireAdmin();
  const admin = createAdminClient();
  const [held, reported, businesses, likelyClosed] = await Promise.all([
    admin
      .from("reviews")
      .select(REVIEW_FIELDS)
      .eq("status", "held")
      .order("created_at", { ascending: true }),
    admin
      .from("reviews")
      .select(
        `${REVIEW_FIELDS}, reports!inner (id, reason, details, reporter_id, created_at, status)`,
      )
      .in("status", ["published", "hidden"])
      .eq("reports.status", "open")
      .order("created_at", { ascending: true }),
    admin
      .from("businesses")
      .select("id, name, address, locality, region, category, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    admin
      .from("businesses")
      .select(
        "id, slug, name, address, locality, region, category, website, fsq_date_refreshed, business_checks (source, result, checked_at)",
      )
      .eq("open_status", "likely_closed")
      .order("name", { ascending: true }),
  ]);

  const now = Date.now();
  const reportedWithDeadline = (reported.data ?? [])
    .map((r) => {
      const oldest = Math.min(
        ...r.reports.map((rep) => new Date(rep.created_at).getTime()),
      );
      const daysLeft = Math.max(
        0,
        Math.ceil((oldest + REPORT_AUTO_REMOVE_DAYS * DAY_MS - now) / DAY_MS),
      );
      const reporters = new Set(r.reports.map((rep) => rep.reporter_id)).size;
      return { ...r, oldest, daysLeft, reporters };
    })
    .sort((a, b) => a.oldest - b.oldest);

  return {
    held: held.data ?? [],
    reported: reportedWithDeadline,
    businesses: businesses.data ?? [],
    likelyClosed: (likelyClosed.data ?? []).map((b) => {
      const checks = [...b.business_checks].sort(
        (x, y) => Date.parse(y.checked_at) - Date.parse(x.checked_at),
      );
      return {
        ...b,
        noVotes: checks.filter(
          (c) => c.source === "community" && c.result === "closed",
        ).length,
        yesVotes: checks.filter(
          (c) => c.source === "community" && c.result === "open",
        ).length,
        website: b.website
          ? { url: b.website, last: checks.find((c) => c.source === "website") }
          : null,
      };
    }),
  };
}

async function Queues() {
  const {
    held,
    reported: reportedList,
    businesses,
    likelyClosed,
  } = await loadQueues();

  return (
    <>
      <Queue
        title="Reported"
        count={reportedList.length}
        empty="No open reports."
      >
        {reportedList.map((r) => {
          const { reporters, daysLeft } = r;
          return (
            <ReviewItem key={r.id} review={r}>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <Badge tone={r.status === "hidden" ? "bad" : "neutral"}>
                  {r.status === "hidden" ? "Hidden" : "Still published"}
                </Badge>
                <span className="text-muted-foreground">
                  {reporters} {reporters === 1 ? "reporter" : "reporters"} ·
                  auto-removes in {daysLeft} {daysLeft === 1 ? "day" : "days"}
                </span>
              </div>
              <ul className="flex flex-col gap-2 text-sm">
                {r.reports.map((rep) => (
                  <li key={rep.id} className="rounded-xl bg-secondary p-3">
                    <p className="font-semibold">
                      {reasonLabel.get(rep.reason) ?? rep.reason}
                      <span className="font-medium text-muted-foreground">
                        {" "}
                        · {dateFormat.format(new Date(rep.created_at))}
                      </span>
                    </p>
                    {rep.details && (
                      <p className="whitespace-pre-line">{rep.details}</p>
                    )}
                  </li>
                ))}
              </ul>
              <Actions>
                <form action={moderateReview.bind(null, r.id, "publish")}>
                  <SubmitButton variant="outline" className="w-full">
                    {r.status === "hidden" ? "Restore" : "Keep"}
                  </SubmitButton>
                </form>
                <form action={moderateReview.bind(null, r.id, "remove")}>
                  <SubmitButton className="w-full">
                    Remove
                  </SubmitButton>
                </form>
              </Actions>
            </ReviewItem>
          );
        })}
      </Queue>

      <Queue
        title="Held"
        count={held.length}
        empty="No reviews waiting."
      >
        {held.map((r) => (
          <ReviewItem key={r.id} review={r}>
            <p className="text-xs font-semibold text-muted-foreground">
              Why held: {formatReason(r.moderation_reason)}
            </p>
            <Actions>
              <form action={moderateReview.bind(null, r.id, "publish")}>
                <SubmitButton className="w-full">
                  Publish
                </SubmitButton>
              </form>
              <form action={moderateReview.bind(null, r.id, "remove")}>
                <SubmitButton variant="outline" className="w-full">
                  Remove
                </SubmitButton>
              </form>
            </Actions>
          </ReviewItem>
        ))}
      </Queue>

      <Queue
        title="New businesses"
        count={businesses.length}
        empty="No businesses waiting."
      >
        {businesses.map((b) => (
          <li
            key={b.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex flex-col gap-0.5">
              <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                {placeMeta(b)}
              </p>
              <p className="text-base font-bold">{b.name}</p>
              {b.address && (
                <p className="text-sm text-muted-foreground">{b.address}</p>
              )}
              <p className="text-xs font-medium text-muted-foreground">
                Added {dateFormat.format(new Date(b.created_at))}
              </p>
            </div>
            <Actions>
              <form action={moderateBusiness.bind(null, b.id, "publish")}>
                <SubmitButton className="w-full">
                  Publish
                </SubmitButton>
              </form>
              <form action={moderateBusiness.bind(null, b.id, "reject")}>
                <SubmitButton variant="outline" className="w-full">
                  Reject
                </SubmitButton>
              </form>
            </Actions>
          </li>
        ))}
      </Queue>

      <Queue
        title="Likely closed"
        count={likelyClosed.length}
        empty="No businesses reported closed."
      >
        {likelyClosed.map((b) => (
          <li
            key={b.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex flex-col gap-0.5">
              <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                {placeMeta(b)}
              </p>
              <Link
                href={`/b/${b.slug}`}
                className="text-base font-bold text-brand-strong hover:underline"
              >
                {b.name}
              </Link>
              {b.address && (
                <p className="text-sm text-muted-foreground">{b.address}</p>
              )}
              <p className="text-xs font-medium text-muted-foreground">
                {b.noVotes} said closed · {b.yesVotes} said open
                {b.website &&
                  ` · website ${b.website.last ? `${b.website.last.result === "down" ? "down" : "ok"} (${dateFormat.format(new Date(b.website.last.checked_at))})` : "not checked"}`}
                {b.fsq_date_refreshed &&
                  ` · Foursquare data from ${dateFormat.format(new Date(b.fsq_date_refreshed))}`}
              </p>
            </div>
            <Actions>
              <form action={curateBusiness.bind(null, b.id, "closed")}>
                <SubmitButton className="w-full">Mark closed</SubmitButton>
              </form>
              <form action={curateBusiness.bind(null, b.id, "open")}>
                <SubmitButton variant="outline" className="w-full">
                  Still open
                </SubmitButton>
              </form>
            </Actions>
          </li>
        ))}
      </Queue>
    </>
  );
}

/** "text:phone,abuse:new_account" → "phone, new account" */
function formatReason(reason: string | null): string {
  if (!reason) return "unknown";
  return reason
    .split(",")
    .map((c) => (c.split(":")[1] ?? c).replace(/_/g, " "))
    .join(", ");
}

function Queue({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg leading-6 font-bold">
        {title}{" "}
        <span className="text-sm font-semibold text-muted-foreground">
          ({count})
        </span>
      </h2>
      {count === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">{children}</ul>
      )}
    </section>
  );
}

function ReviewItem({
  review,
  children,
}: {
  review: PublicReview & {
    created_at: string;
    businesses: { slug: string; name: string } | null;
  };
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3">
      <p className="text-sm font-semibold">
        {review.businesses ? (
          <Link
            href={`/b/${review.businesses.slug}`}
            className="text-brand-strong hover:underline"
          >
            {review.businesses.name}
          </Link>
        ) : (
          "Business"
        )}
        <span className="font-medium text-muted-foreground">
          {" "}
          · {dateFormat.format(new Date(review.created_at))}
        </span>
      </p>
      <ReviewCard review={review} showReportLink={false} />
      <div className="flex flex-col gap-3 px-1">{children}</div>
    </li>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2">{children}</div>;
}

function Badge({
  tone,
  children,
}: {
  tone: "bad" | "neutral";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1",
        tone === "bad" && "bg-bad-soft text-bad",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </span>
  );
}
