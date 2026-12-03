import * as Sentry from "@sentry/nextjs";

import { SENTRY_DATA_COLLECTION } from "./src/lib/sentry";

// Solo errores (sin tracing) y solo en production.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: process.env.VERCEL_ENV === "production",
  environment: process.env.VERCEL_ENV,
  dataCollection: SENTRY_DATA_COLLECTION,
});
