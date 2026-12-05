import { searchMeta } from "@/lib/format";

import type { MapPlace } from "./place-sheet";

export type SearchState = "loading" | "done" | "error";

export function SearchResultsSheet({
  query,
  state,
  results,
  onPick,
  onAdd,
}: {
  query: string;
  state: SearchState;
  results: MapPlace[];
  onPick: (place: MapPlace) => void;
  onAdd: () => void;
}) {
  const heading =
    state === "error"
      ? "Search isn't working right now. Try again."
      : state === "loading" && results.length === 0
        ? "Searching this area…"
        : results.length === 0
          ? `No places named “${query}” here. Try zooming out.`
          : `${results.length} ${results.length === 1 ? "place" : "places"} in this area`;

  return (
    <section
      aria-label="Places in this area"
      className="absolute inset-x-0 bottom-0 flex max-h-[45vh] flex-col gap-2 rounded-t-2xl bg-card px-4 pt-2 pb-4 shadow-[0_-4px_16px_rgba(31,27,22,0.08)]"
    >
      <span
        aria-hidden="true"
        className="h-1 w-9 shrink-0 self-center rounded-full bg-border"
      />
      <p role="status" className="text-sm font-semibold">
        {heading}
      </p>
      {results.length > 0 && (
        <ul className="-mx-4 min-h-0 overflow-y-auto border-t border-border">
          {results.map((place) => (
            <li key={place.slug}>
              <button
                type="button"
                onClick={() => onPick(place)}
                className="flex min-h-11 w-full flex-col justify-center border-b border-border px-4 py-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
              >
                <span className="text-base font-semibold">{place.name}</span>
                <span className="text-xs font-medium text-muted-foreground">
                  {searchMeta(place)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="h-11 shrink-0 self-start text-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:underline"
      >
        Can&apos;t find it? Add a business
      </button>
    </section>
  );
}
