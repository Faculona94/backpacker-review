// Curaduría de negocios (Fase 8.2): resume las señales de `business_checks`
// en `businesses.open_status`. Reglas puras; las usan la Server Action del
// voto, las acciones de admin y el cron de verificación.

import {
  CLOSED_VOTES_TO_HIDE,
  type CheckResult,
  type CheckSource,
  type OpenStatus,
} from "@/lib/constants";

export type Check = {
  source: CheckSource;
  result: CheckResult;
  /** Solo en votos de la comunidad. */
  userId: string | null;
  checkedAt: string;
};

export type OpenStatusDecision = {
  openStatus: OpenStatus;
  /** Último "Yes" de la comunidad o "open" de admin; null si nunca. */
  lastVerifiedAt: string | null;
};

const time = (c: Check) => new Date(c.checkedAt).getTime();

/**
 * - Admin y FSQ son la autoridad: el último de ellos que diga `closed` deja el
 *   negocio `closed` (final: la comunidad ya no lo reabre; admin sí).
 * - Un "Yes" (o admin `open`) lo deja `open` y reinicia el conteo de "No".
 * - Desde ese reinicio: "No" de usuarios distintos + 1 si el último chequeo de
 *   website dio `down` ≥ CLOSED_VOTES_TO_HIDE, con al menos un "No" →
 *   `likely_closed`. El website nunca oculta solo.
 * - Sin señales → `unknown`.
 */
export function decideOpenStatus(checks: readonly Check[]): OpenStatusDecision {
  const sorted = [...checks].sort((a, b) => time(a) - time(b));

  const authority = sorted.filter(
    (c) => c.source === "admin" || (c.source === "fsq" && c.result === "closed"),
  );
  const lastAuthority = authority.at(-1);
  if (lastAuthority?.result === "closed") {
    return { openStatus: "closed", lastVerifiedAt: null };
  }

  const confirmations = sorted.filter(
    (c) =>
      (c.source === "community" && c.result === "open") ||
      (c.source === "admin" && c.result === "open"),
  );
  const lastConfirmation = confirmations.at(-1);
  const since = lastConfirmation ? time(lastConfirmation) : -Infinity;
  const lastVerifiedAt = lastConfirmation?.checkedAt ?? null;

  const noVoters = new Set(
    sorted
      .filter(
        (c) =>
          c.source === "community" &&
          c.result === "closed" &&
          c.userId !== null &&
          time(c) > since,
      )
      .map((c) => c.userId),
  );
  const lastWebsite = sorted.filter((c) => c.source === "website").at(-1);
  const websiteDown =
    lastWebsite?.result === "down" && time(lastWebsite) > since ? 1 : 0;

  if (noVoters.size > 0 && noVoters.size + websiteDown >= CLOSED_VOTES_TO_HIDE) {
    return { openStatus: "likely_closed", lastVerifiedAt };
  }
  if (lastConfirmation) return { openStatus: "open", lastVerifiedAt };
  return { openStatus: "unknown", lastVerifiedAt: null };
}

/**
 * URL a chequear a partir del website de Foursquare. Solo http(s) a un
 * hostname público (sin IPs, localhost ni puertos raros): evita que el cron
 * pegue a hosts internos.
 */
export function websiteUrl(raw: string | null): URL | null {
  if (!raw?.trim()) return null;
  const value = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "80" && url.port !== "443") return null;
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal")) {
    return null;
  }
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  return url;
}

/** Resultado de un chequeo HTTP: `down` si no responde o el sitio no existe. */
export function classifyWebsite(
  outcome: { status: number } | { error: true },
): Extract<CheckResult, "ok" | "down"> {
  if ("error" in outcome) return "down";
  const { status } = outcome;
  return status === 404 || status === 410 || status >= 500 ? "down" : "ok";
}
