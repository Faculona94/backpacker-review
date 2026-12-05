import { formatScore } from "@/lib/aggregates";
import { cn } from "@/lib/utils";

export type RatingBarRow = { label: string; value: number };

/** Promedios 1–5 como barras de 5 segmentos (ficha y card del pin). */
export function RatingBars({ rows }: { rows: RatingBarRow[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-3">
          <span className="w-[120px] text-sm font-medium">{r.label}</span>
          <span
            role="img"
            aria-label={`${formatScore(r.value)} out of 5`}
            className="grid flex-1 grid-cols-5 gap-1"
          >
            {[1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={cn(
                  "h-2 rounded-full",
                  i <= Math.round(r.value) ? "bg-primary" : "bg-border",
                )}
              />
            ))}
          </span>
          <span aria-hidden="true" className="w-7 text-right text-sm font-bold">
            {formatScore(r.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Filas con valor (descarta los promedios null). */
export function ratingRows(
  rows: { label: string; value: number | null | undefined }[],
): RatingBarRow[] {
  return rows.filter((r): r is RatingBarRow => typeof r.value === "number");
}
