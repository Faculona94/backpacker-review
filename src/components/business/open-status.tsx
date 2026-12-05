import { Check, X } from "lucide-react";
import Link from "next/link";

import { answerOpen } from "@/app/b/[slug]/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import type { OpenStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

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

/**
 * Pregunta de 1 toque, discreta (línea gris al pie de la ficha). Requiere
 * login (2 "No" de usuarios distintos ocultan el negocio).
 */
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
  const label = myAnswer
    ? `Thanks, you said ${myAnswer === "yes" ? "Yes" : "No"}.`
    : "Still open?";
  return (
    <section
      aria-label="Is this place still open?"
      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
    >
      <span>{label}</span>
      {signedIn ? (
        <form action={answerOpen.bind(null, slug)} className="flex gap-1.5">
          {(["yes", "no"] as const).map((answer) => (
            <SubmitButton
              key={answer}
              name="answer"
              value={answer}
              variant="ghost"
              size="sm"
              aria-pressed={myAnswer === answer}
              className={cn(
                "h-7 gap-1 bg-secondary px-3 text-xs font-medium hover:bg-secondary/70",
                myAnswer === answer
                  ? "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {myAnswer === answer && (
                <Check strokeWidth={2} className="size-3" aria-hidden="true" />
              )}
              {answer === "yes" ? "Yes" : "No"}
            </SubmitButton>
          ))}
        </form>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(`/b/${slug}`)}`}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Log in to answer
        </Link>
      )}
    </section>
  );
}
