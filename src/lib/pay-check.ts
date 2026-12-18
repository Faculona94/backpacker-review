import {
  AWARD_RATES,
  type AwardId,
  type EmploymentBasis,
  type PayType,
} from "@/lib/constants";

export type PayCheckInput = {
  mode: PayType;
  basis: EmploymentBasis;
  award: AwardId;
  /** Por hora (mode = "hourly"). */
  hourly: number | null;
  /** Por pieza (mode = "piece"): pago por pieza × piezas por hora. */
  perPiece: number | null;
  piecesPerHour: number | null;
};

export type PayCheckResult = {
  /** $/h que gana (redondeado al centavo). */
  rate: number;
  /** Mínimo legal por hora para ese award y tipo de contrato. */
  minimum: number;
  below: boolean;
  /** Cuánto le falta por hora para el mínimo (0 si no está por debajo). */
  gap: number;
};

const toCents = (n: number) => Math.round(n * 100);

/**
 * Monto escrito por el usuario → número. Acepta "$", espacios y coma decimal
 * ("30,5"). Vacío o inválido → null.
 */
export function parseAmount(text: string): number | null {
  const clean = text.trim().replace(/^\$/, "").trim().replace(",", ".");
  if (clean === "" || !/^\d*\.?\d+$|^\d+\.$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

/** Mínimo por hora del award: casual incluye el 25% de loading. */
export function minimumFor(award: AwardId, basis: EmploymentBasis): number {
  const rates = AWARD_RATES.awards[award];
  return basis === "casual" ? rates.casual : rates.base;
}

/**
 * Mínimo del nivel siguiente (nota "after your first months"); null cuando no
 * hay niveles ("Not sure" = National Minimum Wage).
 */
export function nextLevelFor(
  award: AwardId,
  basis: EmploymentBasis,
): number | null {
  const rates = AWARD_RATES.awards[award];
  if (!("next" in rates)) return null;
  return basis === "casual" ? rates.next.casual : rates.next.base;
}

/** $/h a partir de lo cargado; null si falta algo o no es positivo. */
export function hourlyFrom(input: PayCheckInput): number | null {
  if (input.mode === "hourly") {
    return input.hourly !== null && input.hourly > 0 ? input.hourly : null;
  }
  const { perPiece, piecesPerHour } = input;
  if (perPiece === null || piecesPerHour === null) return null;
  if (perPiece <= 0 || piecesPerHour <= 0) return null;
  return toCents(perPiece * piecesPerHour) / 100;
}

/**
 * Compara lo que gana con el mínimo del award. Se compara en centavos para que
 * "exactamente el mínimo" nunca quede por debajo por redondeo de punto flotante.
 */
export function checkPay(input: PayCheckInput): PayCheckResult | null {
  const rate = hourlyFrom(input);
  if (rate === null) return null;
  const minimum = minimumFor(input.award, input.basis);
  const gapCents = toCents(minimum) - toCents(rate);
  return {
    rate: toCents(rate) / 100,
    minimum,
    below: gapCents > 0,
    gap: Math.max(0, gapCents) / 100,
  };
}
