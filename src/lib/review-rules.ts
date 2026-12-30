// Reglas puras del form de reseña v2 (Fase 8.9): trimestre, modo del form y
// borrador local.

import type { ReviewStatus } from "./constants";

/**
 * Inicio del trimestre calendario (UTC) de una fecha, como `YYYY-MM-01`.
 * Igual que la columna generada `reviews.quarter`.
 */
export function quarterStart(date: Date): string {
  const month = Math.floor(date.getUTCMonth() / 3) * 3 + 1;
  return `${date.getUTCFullYear()}-${String(month).padStart(2, "0")}-01`;
}

export type ReviewMode = "new" | "edit" | "blocked";

/**
 * Qué hace el form según la reseña del autor en el trimestre actual (sin las
 * que borró él mismo): sin reseña → nueva; publicada o en revisión → se edita
 * (y se re-evalúa); oculta o removida por moderación → no se puede reseñar de
 * nuevo hasta el trimestre siguiente.
 */
export function reviewMode(existing: { status: string } | null): ReviewMode {
  if (!existing) return "new";
  const status = existing.status as ReviewStatus;
  return status === "published" || status === "held" ? "edit" : "blocked";
}

// --- Borrador (localStorage) -------------------------------------------------

const DRAFT_VERSION = 1;

export type Draft<V> = { values: V; step: number };

/** Clave por negocio: cada ficha tiene su borrador. */
export function draftKey(slug: string): string {
  return `review-draft:${slug}`;
}

export function serializeDraft<V>(draft: Draft<V>): string {
  return JSON.stringify({ v: DRAFT_VERSION, ...draft });
}

/**
 * Lee un borrador guardado. Valida la forma contra `template` (mismas claves,
 * strings o listas de strings): un borrador corrupto, de otra versión o de un
 * form con otros campos devuelve null. Las claves que falten toman el valor
 * del template.
 */
export function parseDraft<V extends Record<string, string | string[]>>(
  raw: string | null,
  template: V,
  maxStep: number,
): Draft<V> | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { v, values, step } = data as Record<string, unknown>;
  if (v !== DRAFT_VERSION || typeof values !== "object" || values === null) {
    return null;
  }

  const out: Record<string, string | string[]> = { ...template };
  for (const [key, value] of Object.entries(values)) {
    if (!(key in template)) return null;
    const expected = template[key];
    if (Array.isArray(expected)) {
      if (!Array.isArray(value) || !value.every((x) => typeof x === "string")) {
        return null;
      }
      out[key] = value;
    } else {
      if (typeof value !== "string") return null;
      out[key] = value;
    }
  }

  const n = typeof step === "number" && Number.isInteger(step) ? step : 0;
  return { values: out as V, step: Math.min(Math.max(n, 0), maxStep) };
}
