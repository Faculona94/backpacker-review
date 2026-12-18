import posthog from "posthog-js";

import type { AwardId, EmploymentBasis, PayType } from "@/lib/constants";
import type { LegitLevel } from "@/lib/legit";

/**
 * Eventos de producto (PostHog). Solo se envían en production: si PostHog no se
 * inicializó (ver `src/instrumentation-client.ts`), `track` no hace nada.
 * Nunca se manda contenido de reseñas ni datos del autor.
 */
export type AnalyticsEvents = {
  search: { query: string; results: number };
  view_business: {
    slug: string;
    category: string | null;
    region: string | null;
    reviews: number;
  };
  start_review: { slug: string; editing: boolean };
  submit_review: { slug: string; status: "published" | "held" };
  affiliate_click: { partner: string; placement: "resources" | "business" };
  home_tool_click: { tool: "pay" | "legit" };
  home_chip_click: { chip: string };
  home_feed_click: { slug: string };
  review_cta_click: { placement: "home" | "nav" | "header" };
  /** Sin montos: solo qué se eligió y si dio por debajo del mínimo. */
  pay_check_used: {
    award: AwardId;
    basis: EmploymentBasis;
    mode: PayType;
    below: boolean;
  };
  legit_check_used: { level: LegitLevel };
};

export function track<E extends keyof AnalyticsEvents>(
  event: E,
  properties: AnalyticsEvents[E],
) {
  if (!posthog.__loaded) return;
  posthog.capture(event, properties);
}

const SEARCH_SETTLE_MS = 1000;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

/** Cuenta la búsqueda cuando el término se asienta, no en cada tecla. */
export function trackSearch(query: string, results: number) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(
    () => track("search", { query, results }),
    SEARCH_SETTLE_MS,
  );
}
