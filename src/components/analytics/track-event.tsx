"use client";

import { useEffect } from "react";

import { track, type AnalyticsEvents } from "@/lib/analytics";

/** Dispara un evento al montar; para usar desde Server Components. */
export function TrackEvent<E extends keyof AnalyticsEvents>({
  event,
  properties,
}: {
  event: E;
  properties: AnalyticsEvents[E];
}) {
  const key = JSON.stringify(properties);
  useEffect(() => {
    track(event, JSON.parse(key) as AnalyticsEvents[E]);
  }, [event, key]);
  return null;
}
