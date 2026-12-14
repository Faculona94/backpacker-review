/** "Farm · Bundaberg QLD" */
export function placeMeta(b: {
  category: string | null;
  locality: string | null;
  region: string | null;
}): string {
  const place = [b.locality, b.region].filter(Boolean).join(" ");
  return [b.category, place].filter(Boolean).join(" · ");
}

/**
 * Contexto de una sugerencia de búsqueda, lugar primero para distinguir
 * homónimos: "Margaret River WA · Restaurant".
 */
export function searchMeta(b: {
  category: string | null;
  locality: string | null;
  region: string | null;
}): string {
  const place = [b.locality, b.region].filter(Boolean).join(" ");
  return [place, b.category].filter(Boolean).join(" · ");
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** "Mar 2026" */
export function monthYear(month: number, year: number): string {
  return `${MONTHS[month - 1] ?? ""} ${year}`.trim();
}

/** "$31/h", "$30.50/h" */
export function hourlyRate(rate: number): string {
  return `$${Number.isInteger(rate) ? rate : rate.toFixed(2)}/h`;
}

/** "3 Dec" (fecha corta, día primero como en Australia). */
export function dayMonth(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ""}`;
}
