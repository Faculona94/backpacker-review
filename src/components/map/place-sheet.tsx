import { X } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { placeMeta } from "@/lib/format";

export type MapPlace = {
  slug: string;
  name: string;
  category: string | null;
  locality: string | null;
  region: string | null;
  review_count: number;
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
          <p className="text-sm text-muted-foreground">
            {count === 0
              ? "No reviews yet"
              : `${count} ${count === 1 ? "review" : "reviews"}`}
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
      <Button asChild size="lg" className="h-12 w-full">
        <Link href={`/b/${place.slug}`}>
          {count === 0 ? "See business" : "See reviews"}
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
