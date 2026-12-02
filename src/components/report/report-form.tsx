"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { submitReport } from "@/app/report/actions";
import type { ReportFormState } from "@/app/report/schema";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  REPORT_AUTO_REMOVE_DAYS,
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

const initialState: ReportFormState = { status: "idle" };

export function ReportForm({
  reviewId,
  businessSlug,
}: {
  reviewId: string;
  businessSlug: string | null;
}) {
  const [state, action, pending] = useActionState(submitReport, initialState);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-4">
        <div
          role="status"
          className="rounded-2xl border border-border bg-good-soft p-4 text-sm text-good"
        >
          <p className="font-semibold">Thanks. We&apos;ll look into it.</p>
          <p>
            If a report isn&apos;t resolved within {REPORT_AUTO_REMOVE_DAYS}{" "}
            days, the review is taken down.
          </p>
        </div>
        {businessSlug && (
          <Button asChild className="w-full">
            <Link href={`/b/${businessSlug}`}>Back to the business</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="review_id" value={reviewId} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-bold">
          What&apos;s wrong with this review?
        </legend>
        {REPORT_REASONS.map((r) => (
          <label
            key={r.value}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 text-sm font-semibold",
              "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
              reason === r.value
                ? "border-foreground bg-card"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            <input
              type="radio"
              name="reason"
              value={r.value}
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
              required
              className="size-4 accent-foreground"
            />
            {r.label}
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        <span>
          Details{" "}
          <span className="font-medium text-muted-foreground">(optional)</span>
          <span className="block text-sm font-normal text-muted-foreground">
            Tell us what&apos;s inaccurate or which part identifies someone.
          </span>
        </span>
        <textarea
          name="details"
          rows={4}
          maxLength={REPORT_DETAILS_MAX}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="resize-none rounded-2xl border border-input bg-card p-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <span className="self-end text-xs font-medium text-muted-foreground">
          {details.length} / {REPORT_DETAILS_MAX}
        </span>
      </label>

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-2xl border border-border bg-bad-soft p-4 text-sm font-semibold text-bad"
        >
          {state.message}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending || !reason}
        className="h-[52px] w-full"
      >
        {pending && <Spinner decorative className="size-4" />}
        {pending ? "Sending…" : "Send report"}
      </Button>
      <p className="-mt-3 text-center text-xs text-muted-foreground">
        Your name and email are never shown to the business or other users.
      </p>
    </form>
  );
}
