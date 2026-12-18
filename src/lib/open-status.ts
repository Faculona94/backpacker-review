// Curaduría de negocios (Fase 8.2): resume las señales de `business_checks`
// en `businesses.open_status`. Reglas puras; las usan la Server Action del
// voto y las acciones de admin.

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
 *   negocio `closed` (final: la comunidad ya no lo reabre; admin o FSQ sí).
 * - Solo cuentan las señales desde la última de la autoridad: un `open` de
 *   admin o FSQ reinicia todo (el de admin además confirma abierto).
 * - Un "Yes" (o admin `open`) lo deja `open` y reinicia el conteo de "No".
 * - Desde ese reinicio: "No" de usuarios distintos ≥ CLOSED_VOTES_TO_HIDE →
 *   `likely_closed`.
 * - Sin señales → `unknown`.
 * `closed` y `likely_closed` son soft delete: RLS los oculta con sus reseñas.
 */
export function decideOpenStatus(checks: readonly Check[]): OpenStatusDecision {
  const sorted = [...checks].sort((a, b) => time(a) - time(b));

  const authority = sorted.filter((c) => c.source === "admin" || c.source === "fsq");
  const lastAuthority = authority.at(-1);
  if (lastAuthority?.result === "closed") {
    return { openStatus: "closed", lastVerifiedAt: null };
  }
  const reset = lastAuthority ? time(lastAuthority) : -Infinity;
  const recent = sorted.filter((c) => time(c) >= reset);

  const confirmations = recent.filter(
    (c) =>
      (c.source === "community" && c.result === "open") ||
      (c.source === "admin" && c.result === "open"),
  );
  const lastConfirmation = confirmations.at(-1);
  const since = lastConfirmation ? time(lastConfirmation) : reset;
  const lastVerifiedAt = lastConfirmation?.checkedAt ?? null;

  const noVoters = new Set(
    recent
      .filter(
        (c) =>
          c.source === "community" &&
          c.result === "closed" &&
          c.userId !== null &&
          time(c) > since,
      )
      .map((c) => c.userId),
  );

  if (noVoters.size >= CLOSED_VOTES_TO_HIDE) {
    return { openStatus: "likely_closed", lastVerifiedAt };
  }
  if (lastConfirmation) return { openStatus: "open", lastVerifiedAt };
  return { openStatus: "unknown", lastVerifiedAt: null };
}
