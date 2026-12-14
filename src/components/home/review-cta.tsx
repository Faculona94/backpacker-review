import { Lock, Plus } from "lucide-react";

import { TrackedLink } from "@/components/analytics/tracked-link";

/** Tarjeta oscura con el único CTA primario de la home. */
export function ReviewCta() {
  return (
    <section
      aria-labelledby="review-cta-heading"
      className="flex flex-col gap-3.5 rounded-2xl bg-foreground p-5 text-background lg:p-6"
    >
      <div className="flex flex-col gap-1.5">
        <h2 id="review-cta-heading" className="text-[22px] leading-7 font-extrabold">
          Worked somewhere in Australia?
        </h2>
        <p className="text-sm text-background/80">
          Share pay and conditions in about 2 minutes. Help the next backpacker.
        </p>
      </div>
      <TrackedLink
        href="/review/new"
        event="review_cta_click"
        properties={{ placement: "home" }}
        className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-primary text-base font-bold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Plus strokeWidth={2} className="size-5" aria-hidden="true" />
        Write a review
      </TrackedLink>
      <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-background/80">
        <Lock strokeWidth={1.75} className="size-3.5" aria-hidden="true" />
        Always anonymous · Checked automatically
      </p>
    </section>
  );
}
