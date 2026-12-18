"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { track, type AnalyticsEvents } from "@/lib/analytics";

/** `Link` que manda un evento al hacer click; para usar desde Server Components. */
export function TrackedLink<E extends keyof AnalyticsEvents>({
  event,
  properties,
  onClick,
  ...props
}: ComponentProps<typeof Link> & {
  event: E;
  properties: AnalyticsEvents[E];
}) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        track(event, properties);
        onClick?.(e);
      }}
    />
  );
}
