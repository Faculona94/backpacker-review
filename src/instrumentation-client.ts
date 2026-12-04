import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";

import { SENTRY_DATA_COLLECTION } from "@/lib/sentry";

// Analytics y errores solo en production (Vercel define NEXT_PUBLIC_VERCEL_ENV).
const production = process.env.NEXT_PUBLIC_VERCEL_ENV === "production";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: production,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV,
  dataCollection: SENTRY_DATA_COLLECTION,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
if (production && posthogKey) {
  posthog.init(posthogKey, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    defaults: "2026-01-30",
    // Anonimato: nunca se identifica al usuario ni se graban sesiones.
    person_profiles: "never",
    autocapture: false,
    disable_session_recording: true,
    capture_exceptions: false,
  });
}
