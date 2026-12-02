/**
 * URL pública del sitio (metadataBase, sitemap, robots). En Vercel sale de
 * `VERCEL_PROJECT_PRODUCTION_URL`, que la plataforma define sola.
 */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const SITE_NAME = "BackpackerReview";
