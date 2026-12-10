"use client";

import { ExternalLink } from "lucide-react";

import { track, type AnalyticsEvents } from "@/lib/analytics";
import type { VisiblePartner } from "@/lib/partners";

type Placement = AnalyticsEvents["affiliate_click"]["placement"];

/** Card de un partner. Los afiliados llevan badge y registran el click. */
export function PartnerCard({
  partner,
  placement,
}: {
  partner: VisiblePartner;
  placement: Placement;
}) {
  return (
    <a
      href={partner.url}
      target="_blank"
      rel={
        partner.affiliate
          ? "sponsored noopener noreferrer"
          : "noopener noreferrer"
      }
      onClick={
        partner.affiliate
          ? () => track("affiliate_click", { partner: partner.id, placement })
          : undefined
      }
      className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
    >
      <span className="flex items-start justify-between gap-2 text-base font-bold">
        {partner.title}
        <ExternalLink
          strokeWidth={1.75}
          className="mt-1 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </span>
      <span className="text-sm text-muted-foreground">
        {partner.description}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-brand-strong">
          {partner.source}
        </span>
        {partner.affiliate && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            Affiliate
          </span>
        )}
        <span className="sr-only"> (opens in a new tab)</span>
      </span>
    </a>
  );
}
