import { Check, X } from "lucide-react";
import Link from "next/link";

import { answerOpen } from "@/app/b/[slug]/actions";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import type { OpenStatus } from "@/lib/constants";

const monthYear = new Intl.DateTimeFormat("en-AU", {
  month: "short",
  year: "numeric",
  timeZone: "Australia/Sydney",
});

/** "Confirmed open · Dec 2026" (último Yes de la comunidad o admin). */
export function ConfirmedOpen({
  openStatus,
  lastVerifiedAt,
}: {
  openStatus: OpenStatus;
  lastVerifiedAt: string | null;
}) {
  if (openStatus !== "open" || !lastVerifiedAt) return null;
  return (
    <p className="mt-1 inline-flex items-center gap-1 self-start rounded-full bg-good-soft px-2.5 py-1 text-xs font-semibold text-good">
      <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
      Confirmed open · {monthYear.format(new Date(lastVerifiedAt))}
    </p>
  );
}

/** Banner de la ficha cuando el negocio figura cerrado. */
export function ClosedBanner({ openStatus }: { openStatus: OpenStatus }) {
  if (openStatus !== "likely_closed" && openStatus !== "closed") return null;
  const closed = openStatus === "closed";
  return (
    <div role="status" className="flex flex-col gap-1 rounded-2xl bg-bad-soft p-4 text-bad">
      <p className="inline-flex items-center gap-1 text-sm font-semibold">
        <X strokeWidth={2.5} className="size-4" aria-hidden="true" />
        {closed ? "Closed" : "Reported closed"}
      </p>
      <p className="text-sm">
        {closed
          ? "This place is listed as closed. Reviews are kept for reference."
          : "People say this place has closed. Still open? Let us know below."}
      </p>
    </div>
  );
}

/** Pregunta de 1 toque. Requiere login (2 "No" de usuarios distintos ocultan el negocio). */
export function StillOpenQuestion({
  slug,
  openStatus,
  signedIn,
  myAnswer,
}: {
  slug: string;
  openStatus: OpenStatus;
  signedIn: boolean;
  myAnswer: "yes" | "no" | null;
}) {
  if (openStatus === "closed") return null;
  return (
    <section
      aria-labelledby="still-open-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="still-open-heading" className="text-sm font-semibold">
          Is this place still open?
        </h2>
        <p className="text-xs text-muted-foreground">
          {myAnswer
            ? `Thanks, you said ${myAnswer === "yes" ? "it's open" : "it's closed"}. You can change your answer.`
            : "One tap helps keep the map accurate."}
        </p>
      </div>
      {signedIn ? (
        <form action={answerOpen.bind(null, slug)} className="grid grid-cols-2 gap-2">
          <SubmitButton
            name="answer"
            value="yes"
            variant={myAnswer === "yes" ? "secondary" : "outline"}
            aria-pressed={myAnswer === "yes"}
          >
            {myAnswer === "yes" && <Check strokeWidth={2} aria-hidden="true" />}
            Yes
          </SubmitButton>
          <SubmitButton
            name="answer"
            value="no"
            variant={myAnswer === "no" ? "secondary" : "outline"}
            aria-pressed={myAnswer === "no"}
          >
            {myAnswer === "no" && <Check strokeWidth={2} aria-hidden="true" />}
            No
          </SubmitButton>
        </form>
      ) : (
        <Button asChild variant="outline" className="w-full">
          <Link href={`/login?next=${encodeURIComponent(`/b/${slug}`)}`}>
            Log in to answer
          </Link>
        </Button>
      )}
    </section>
  );
}
