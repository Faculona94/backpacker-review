"use client";

import { useEffect, useRef } from "react";

import { track, type AnalyticsEvents } from "@/lib/analytics";

const SETTLE_MS = 1000;

/**
 * Envía el evento cuando `properties` deja de cambiar por 1 s, una sola vez por
 * combinación distinta (no en cada tecla). `null` = todavía nada que contar.
 */
export function useSettledTrack<E extends keyof AnalyticsEvents>(
  event: E,
  properties: AnalyticsEvents[E] | null,
) {
  const sent = useRef(new Set<string>());
  const key = properties === null ? null : JSON.stringify(properties);
  useEffect(() => {
    if (key === null || sent.current.has(key)) return;
    const timer = setTimeout(() => {
      sent.current.add(key);
      track(event, JSON.parse(key) as AnalyticsEvents[E]);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [event, key]);
}
