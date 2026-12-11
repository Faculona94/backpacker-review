"use client";

import { LocateFixed, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ServiceListing } from "@/lib/listings";

import { ListingCard } from "./listing-card";
import type { Bounds } from "./services-map";

// MapLibre needs window/WebGL: client-only.
const ServicesMap = dynamic(() => import("./services-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <Spinner label="Loading map" className="size-6" />
    </div>
  ),
});

const inside = (b: Bounds, l: ServiceListing) =>
  l.lat >= b.south && l.lat <= b.north && l.lng >= b.west && l.lng <= b.east;

/** Mapa de avisos arriba y, debajo, los avisos del área visible. */
export function ServicesExplorer({
  listings,
}: {
  listings: ServiceListing[];
}) {
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [adding, setAdding] = useState(false);

  const visible = useMemo(
    () => (bounds ? listings.filter((l) => inside(bounds, l)) : listings),
    [bounds, listings],
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) {
      document
        .getElementById(`listing-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, []);

  const showOnMap = (id: string) => {
    setSelectedId(id);
    setFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 -mt-6 h-[55dvh] min-h-[320px]">
        <ServicesMap
          listings={listings}
          selectedId={selectedId}
          focus={focus}
          adding={adding}
          onSelect={select}
          onBoundsChange={setBounds}
          onCancelAdd={() => setAdding(false)}
        />
      </div>

      {!adding && (
        <Button
          size="lg"
          className="h-12 w-full sm:w-auto sm:self-start"
          onClick={() => {
            setSelectedId(null);
            setAdding(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Plus strokeWidth={1.75} />
          Post a listing
        </Button>
      )}

      <section aria-labelledby="listings-heading" className="flex flex-col gap-3">
        <h2 id="listings-heading" className="text-lg leading-6 font-bold">
          {visible.length === listings.length
            ? `${listings.length} ${listings.length === 1 ? "listing" : "listings"}`
            : `${visible.length} of ${listings.length} listings in this area`}
        </h2>
        {visible.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            {listings.length === 0
              ? "No listings yet. Be the first to post one."
              : "No listings in this area. Zoom out to see more."}
          </p>
        ) : (
          visible.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              selected={l.id === selectedId}
              action={
                <button
                  type="button"
                  onClick={() => showOnMap(l.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong underline-offset-4 hover:underline"
                >
                  <LocateFixed strokeWidth={1.75} className="size-3.5" aria-hidden="true" />
                  Show on map
                </button>
              }
            />
          ))
        )}
      </section>
    </div>
  );
}
