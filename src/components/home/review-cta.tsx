import { Plus } from "lucide-react";

import { TrackedLink } from "@/components/analytics/tracked-link";

/** Tarjeta oscura con el único CTA primario de la home. */
export function ReviewCta() {
  return (
    <section
      aria-labelledby="review-cta-heading"
      className="flex flex-col gap-3 rounded-2xl bg-foreground p-5 text-background"
    >
      <span className="text-xs font-bold tracking-wide text-brand-on-dark uppercase">
        Be the first in your town
      </span>
      <h2 id="review-cta-heading" className="text-[22px] leading-7 font-extrabold">
        Worked somewhere? Add it in 60 sec.
      </h2>
      <p className="text-sm text-background/75">
        Anonymous. We never show your name or exact dates.
      </p>
      <TrackedLink
        href="/review/new"
        event="review_cta_click"
        properties={{ placement: "home" }}
        className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-primary text-base font-bold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Plus strokeWidth={2} className="size-5" aria-hidden="true" />
        Add my report
      </TrackedLink>
    </section>
  );
}
