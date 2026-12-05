import { X } from "lucide-react";
import Link from "next/link";

import { ratingRows } from "@/components/business/rating-bars";
import { Button } from "@/components/ui/button";
import { formatScore, overallScore } from "@/lib/aggregates";
import { RATING_LABELS } from "@/lib/constants";
import { placeMeta } from "@/lib/format";

/** Fila de `businesses_in_bbox` (promedios solo de reseñas `published`). */
export type MapPlace = {
  slug: string;
  name: string;
  category: string | null;
  locality: string | null;
  region: string | null;
  review_count: number;
  avg_pay: number | null;
  avg_conditions: number | null;
  avg_treatment: number | null;
  lng: number;
  lat: number;
};

export function PlaceSheet({
  place,
  onClose,
  onAdd,
}: {
  place: MapPlace;
  onClose: () => void;
  onAdd: () => void;
}) {
  const count = Number(place.review_count);
  const score = overallScore({
    reviewCount: count,
    avgPay: place.avg_pay,
    avgConditions: place.avg_conditions,
    avgTreatment: place.avg_treatment,
  });
  const rows = ratingRows([
    { label: RATING_LABELS.pay, value: place.avg_pay },
    { label: RATING_LABELS.conditions, value: place.avg_conditions },
    { label: RATING_LABELS.treatment, value: place.avg_treatment },
  ]);

  return (
    <section
      aria-label={place.name}
      className="absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-2xl bg-card px-4 pt-2 pb-5 shadow-[0_-4px_16px_rgba(31,27,22,0.08)]"
    >
      <span
        aria-hidden="true"
        className="h-1 w-9 self-center rounded-full bg-border"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-lg leading-6 font-bold">{place.name}</h2>
          <p className="text-xs font-medium text-muted-foreground">
            {placeMeta(place)}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
          className="-mt-1 -mr-2"
        >
          <X strokeWidth={1.75} className="size-5" />
        </Button>
      </div>

      {score !== null ? (
        <>
          <p className="flex items-baseline gap-2">
            <span className="text-[32px] leading-[38px] font-extrabold">
              {formatScore(score)}
              <span className="sr-only"> out of 5</span>
            </span>
            <span className="text-sm text-muted-foreground">
              from {count} {count === 1 ? "review" : "reviews"}
            </span>
          </p>
          <ul className="grid grid-cols-3 gap-2">
            {rows.map((r) => (
              <li
                key={r.label}
                className="flex min-w-0 flex-col items-center gap-0.5 rounded-2xl bg-secondary px-2 py-3"
              >
                <span className="flex items-baseline gap-0.5">
                  <span className="text-xl leading-6 font-extrabold">
                    {formatScore(r.value)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xs font-semibold text-muted-foreground"
                  >
                    /5
                  </span>
                  <span className="sr-only"> out of 5</span>
                </span>
                <span className="w-full truncate text-center text-xs font-medium text-muted-foreground">
                  {r.label}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No reviews yet</p>
      )}

      <Button asChild size="lg" className="h-12 w-full">
        <Link href={score !== null ? `/b/${place.slug}` : `/b/${place.slug}/review`}>
          {score !== null ? "See reviews" : "Be the first to review"}
        </Link>
      </Button>
      <Button
        variant="link"
        className="h-11 self-start px-0"
        onClick={onAdd}
      >
        Can&apos;t find it? Add a business
      </Button>
    </section>
  );
}
