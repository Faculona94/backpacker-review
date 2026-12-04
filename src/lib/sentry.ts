import type { BrowserOptions } from "@sentry/nextjs";

/**
 * Qué datos manda Sentry: solo el error y su stack. Nada de usuario, cookies,
 * headers, bodies (las Server Actions llevan el texto de las reseñas), query
 * params, variables locales ni queries a la DB.
 */
export const SENTRY_DATA_COLLECTION: BrowserOptions["dataCollection"] = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  stackFrameVariables: false,
  databaseQueryData: false,
};
