import { MINIMUM_WAGE } from "@/lib/constants";

export type PayBasis = "casual" | "permanent";

export type PayCheckResult =
  | { status: "empty" }
  | { status: "below"; minimum: number; gap: number }
  | { status: "ok"; minimum: number };

/** Mínimo nacional de adultos que aplica según el tipo de contrato. */
export function minimumFor(basis: PayBasis): number {
  return basis === "casual" ? MINIMUM_WAGE.casual : MINIMUM_WAGE.base;
}

/**
 * Compara la paga por hora ingresada (texto del input) con el mínimo.
 * Vacío, no numérico o ≤ 0 → "empty" (no se muestra resultado).
 */
export function checkPay(input: string, basis: PayBasis): PayCheckResult {
  const rate = Number(input.trim().replace(/^\$/, ""));
  if (input.trim() === "" || !Number.isFinite(rate) || rate <= 0) {
    return { status: "empty" };
  }
  const minimum = minimumFor(basis);
  // Redondeo a centavos para evitar falsos "below" por coma flotante.
  const gap = Math.round((minimum - rate) * 100) / 100;
  return gap > 0 ? { status: "below", minimum, gap } : { status: "ok", minimum };
}
