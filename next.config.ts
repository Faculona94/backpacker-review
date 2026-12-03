import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Source maps: solo se suben si hay SENTRY_AUTH_TOKEN, SENTRY_ORG y
// SENTRY_PROJECT en el build (Vercel); sin ellos el build sigue igual.
export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  telemetry: false,
});
