"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { Check, Plus, Search, X } from "lucide-react";
import {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapMouseEvent,
} from "maplibre-gl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AU_BOUNDS } from "@/lib/constants";
import {
  groupLabel,
  matchesGroup,
  parseMapFilters,
  type MapFilters,
} from "@/lib/map-filters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import {
  COLOR,
  createBaseMap,
  nearestFeature,
  pointerOn,
  toFeatures,
} from "./base-map";
import { LocationPicker } from "./location-picker";
import { PlaceSheet, type MapPlace } from "./place-sheet";
import { SearchResultsSheet, type SearchState } from "./search-results-sheet";

const SOURCE = "places";
/** "Find in this area": coincidencias por nombre, destacadas sobre el resto. */
const HITS_SOURCE = "search-hits";
const MIN_QUERY_CHARS = 2;
const SEARCH_LIMIT = 50;
/** Opacidad de los pines que no coinciden mientras hay búsqueda. */
const DIM_OPACITY = 0.35;
/** Below this zoom only reviewed places load (all of Australia fits). */
const ALL_PLACES_ZOOM = 9;
/** Minimum zoom to drop the pin for a new business. */
const ADD_MIN_ZOOM = 14;
const MAX_RESULTS = 2000;
const DEBOUNCE_MS = 250;

type LoadState = "idle" | "loading" | "done" | "error";
type Notice = "low-zoom" | "truncated" | "no-reports" | null;

const NO_FILTERS: MapFilters = {
  group: null,
  counts88: false,
  reviewed: false,
  near: false,
};

type PlaceProps = Omit<MapPlace, "lng" | "lat">;

export default function MapExplorer() {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [selected, setSelected] = useState<MapPlace | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [notice, setNotice] = useState<Notice>(null);
  const [adding, setAdding] = useState(false);
  const [zoom, setZoom] = useState(0);
  // Toggle "Only with reviews": refs para que el load del effect lea el valor actual.
  const [onlyReviews, setOnlyReviews] = useState(false);
  const onlyReviewsRef = useRef(false);
  const loadRef = useRef<() => void>(() => {});
  // "Find in this area": resultados del área visible (null = sin búsqueda).
  const [query, setQuery] = useState("");
  const queryRef = useRef("");
  const [results, setResults] = useState<MapPlace[] | null>(null);
  const [searchState, setSearchState] = useState<SearchState>("done");
  const searchRef = useRef<() => void>(() => {});
  const searching = query.trim().length >= MIN_QUERY_CHARS;
  const [ready, setReady] = useState(false);
  // Filtros de la URL (chips de la home). Ref para que `load` lea el actual.
  const [filters, setFilters] = useState<MapFilters>(NO_FILTERS);
  const filtersRef = useRef<MapFilters>(NO_FILTERS);

  useEffect(() => {
    if (!container.current) return;
    const supabase = createClient();
    const initial = parseMapFilters(new URLSearchParams(window.location.search));
    filtersRef.current = initial;
    onlyReviewsRef.current = initial.reviewed;
    // Sincroniza la UI con la URL una sola vez, al montar.
    setFilters(initial);
    setOnlyReviews(initial.reviewed);
    const map = createBaseMap(container.current, {
      hash: true,
      locate: initial.near,
    });

    // Negocios con alguna reseña published que cuenta para los 88 días.
    let counts88: Promise<Set<string>> | null = null;
    const counts88Slugs = () =>
      (counts88 ??= (async () => {
        const { data } = await supabase
          .from("reviews")
          .select("businesses!inner(slug)")
          .eq("status", "published")
          .eq("counts_88_days", "yes")
          .limit(5000)
          .returns<{ businesses: { slug: string } | null }[]>();
        return new Set(
          (data ?? []).flatMap((r) => (r.businesses ? [r.businesses.slug] : [])),
        );
      })());
    mapRef.current = map;

    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let searchController: AbortController | null = null;
    let searchTimer: ReturnType<typeof setTimeout> | undefined;

    const visibleBbox = () => {
      const b = map.getBounds();
      return {
        min_lng: Math.max(b.getWest(), AU_BOUNDS.minLng),
        min_lat: Math.max(b.getSouth(), AU_BOUNDS.minLat),
        max_lng: Math.min(b.getEast(), AU_BOUNDS.maxLng),
        max_lat: Math.min(b.getNorth(), AU_BOUNDS.maxLat),
      };
    };

    const runSearch = async () => {
      searchController?.abort();
      const term = queryRef.current.trim();
      if (term.length < MIN_QUERY_CHARS) {
        searchController = null;
        map.getSource<GeoJSONSource>(HITS_SOURCE)?.setData(toFeatures([]));
        setResults(null);
        return;
      }
      const current = new AbortController();
      searchController = current;
      setSearchState("loading");
      const { data, error } = await supabase
        .rpc("businesses_in_bbox", {
          ...visibleBbox(),
          only_reviewed: false,
          max_results: SEARCH_LIMIT,
          q: term,
        })
        .abortSignal(current.signal);
      if (current.signal.aborted) return;
      if (error) {
        setSearchState("error");
        return;
      }
      map.getSource<GeoJSONSource>(HITS_SOURCE)?.setData(toFeatures(data));
      setResults(data);
      setSearchState("done");
    };

    const search = () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(runSearch, DEBOUNCE_MS);
    };
    searchRef.current = search;

    const load = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        controller?.abort();
        const current = new AbortController();
        controller = current;
        const lowZoom = map.getZoom() < ALL_PLACES_ZOOM;
        const f = filtersRef.current;
        // "Counts for 88 days" implica reseñas: alcanza con las reseñadas.
        const onlyReviewed = lowZoom || onlyReviewsRef.current || f.counts88;
        setLoadState("loading");
        const { data, error } = await supabase
          .rpc("businesses_in_bbox", {
            ...visibleBbox(),
            only_reviewed: onlyReviewed,
            max_results: MAX_RESULTS,
          })
          .abortSignal(current.signal);
        if (current.signal.aborted) return;
        if (error) {
          setLoadState("error");
          return;
        }
        const slugs88 = f.counts88 ? await counts88Slugs() : null;
        if (current.signal.aborted) return;
        const places = data.filter(
          (p) =>
            (!f.group || matchesGroup(p.category, f.group)) &&
            (!slugs88 || slugs88.has(p.slug)),
        );
        map.getSource<GeoJSONSource>(SOURCE)?.setData(toFeatures(places));
        const reviewed = places.some((p) => p.review_count > 0);
        setNotice(
          !reviewed
            ? "no-reports"
            : onlyReviewsRef.current || f.counts88
              ? null
              : lowZoom
                ? "low-zoom"
                : data.length >= MAX_RESULTS
                  ? "truncated"
                  : null,
        );
        setLoadState("done");
      }, DEBOUNCE_MS);
    };
    loadRef.current = load;

    map.on("load", () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
        clusterProperties: {
          reviewed: [
            "+",
            ["case", [">", ["get", "review_count"], 0], 1, 0],
          ],
        },
      });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: SOURCE,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": [
            "case",
            [">", ["get", "reviewed"], 0],
            COLOR.primary,
            COLOR.card,
          ],
          "circle-stroke-color": [
            "case",
            [">", ["get", "reviewed"], 0],
            COLOR.card,
            COLOR.border,
          ],
          "circle-stroke-width": 2,
          "circle-radius": [
            "step",
            ["get", "point_count"],
            16,
            50,
            20,
            500,
            26,
          ],
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: SOURCE,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 13,
        },
        paint: {
          "text-color": [
            "case",
            [">", ["get", "reviewed"], 0],
            COLOR.card,
            COLOR.ink,
          ],
        },
      });
      map.addLayer({
        id: "places",
        type: "circle",
        source: SOURCE,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": [
            "case",
            [">", ["get", "review_count"], 0],
            COLOR.primary,
            COLOR.muted,
          ],
          // Sin reseñas: puntos chicos que crecen al acercarse (menos ruido).
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            ALL_PLACES_ZOOM,
            ["case", [">", ["get", "review_count"], 0], 8, 3],
            15,
            ["case", [">", ["get", "review_count"], 0], 8, 5],
          ],
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
        },
      });
      map.addSource(HITS_SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "search-hits",
        type: "circle",
        source: HITS_SOURCE,
        paint: {
          "circle-color": COLOR.primary,
          "circle-radius": 8,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "place-selected",
        type: "circle",
        source: SOURCE,
        filter: ["==", ["get", "slug"], ""],
        paint: {
          "circle-color": COLOR.primary,
          "circle-radius": 11,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 3,
        },
      });
      setZoom(map.getZoom());
      setReady(true);
      load();
      search();
    });

    map.on("moveend", () => {
      setZoom(map.getZoom());
      load();
      if (queryRef.current.trim().length >= MIN_QUERY_CHARS) search();
    });

    map.on("click", async (e: MapMouseEvent) => {
      const feature = nearestFeature(map, e.point, [
        "search-hits",
        "places",
        "clusters",
      ]);
      if (!feature || feature.geometry.type !== "Point") {
        setSelected(null);
        return;
      }
      const [lng, lat] = feature.geometry.coordinates as [number, number];
      if (feature.layer.id === "clusters") {
        const source = map.getSource<GeoJSONSource>(SOURCE);
        const clusterId = Number(feature.properties.cluster_id);
        if (!source) return;
        const nextZoom = await source.getClusterExpansionZoom(clusterId);
        map.easeTo({ center: [lng, lat], zoom: nextZoom });
        return;
      }
      // GeoJSON puede perder las props null: los promedios vuelven a null.
      const props = feature.properties as PlaceProps;
      setSelected({
        ...props,
        avg_pay: props.avg_pay ?? null,
        avg_conditions: props.avg_conditions ?? null,
        avg_treatment: props.avg_treatment ?? null,
        lng,
        lat,
      });
    });

    pointerOn(map, ["places", "search-hits", "clusters"]);

    return () => {
      clearTimeout(timer);
      controller?.abort();
      clearTimeout(searchTimer);
      searchController?.abort();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("place-selected")) return;
    map.setFilter("place-selected", [
      "==",
      ["get", "slug"],
      selected?.slug ?? "",
    ]);
  }, [selected]);

  // Mientras hay búsqueda, los pines que no coinciden se atenúan.
  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("places")) return;
    const opacity = searching ? DIM_OPACITY : 1;
    for (const id of ["places", "clusters"]) {
      map.setPaintProperty(id, "circle-opacity", opacity);
      map.setPaintProperty(id, "circle-stroke-opacity", opacity);
    }
    map.setPaintProperty("cluster-count", "text-opacity", opacity);
  }, [searching, ready]);

  const onQueryChange = (value: string) => {
    setQuery(value);
    queryRef.current = value;
    setSelected(null);
    searchRef.current();
  };

  const pickResult = (place: MapPlace) => {
    mapRef.current?.flyTo({
      center: [place.lng, place.lat],
      zoom: Math.max(mapRef.current.getZoom(), 15),
    });
    setSelected(place);
  };

  const startAdding = useCallback(() => {
    setSelected(null);
    setAdding(true);
  }, []);

  const confirmLocation = () => {
    const map = mapRef.current;
    if (!map) return;
    const { lng, lat } = map.getCenter();
    router.push(`/business/new?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
  };

  const closeEnough = zoom >= ADD_MIN_ZOOM;

  /** Quita un filtro de la URL (conserva el #zoom/lat/lng) y recarga. */
  const removeFilter = (e: React.MouseEvent<HTMLButtonElement>) => {
    const key = e.currentTarget.dataset.filter;
    if (key !== "group" && key !== "counts88") return;
    const next = { ...filters, [key]: key === "group" ? null : false };
    filtersRef.current = next;
    setFilters(next);
    const url = new URL(window.location.href);
    url.searchParams.delete(key);
    window.history.replaceState(window.history.state, "", url);
    loadRef.current();
  };

  const activeFilters = [
    filters.group && { key: "group" as const, label: groupLabel(filters.group) },
    filters.counts88 && { key: "counts88" as const, label: "Counts for 88 days" },
  ].filter((f) => f !== null && f !== false);

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-4 pr-16">
        {!adding && (
          <label className="pointer-events-auto flex h-11 w-full items-center gap-2 rounded-full bg-card px-4 shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)] focus-within:ring-[3px] focus-within:ring-ring/50">
            <Search
              className="size-5 shrink-0 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Find in this area"
              autoComplete="off"
              placeholder="Find in this area"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onQueryChange("")}
                className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X strokeWidth={1.75} className="size-4" />
              </button>
            )}
          </label>
        )}
        {!adding && (
          <button
            type="button"
            aria-pressed={onlyReviews}
            onClick={() => {
              const next = !onlyReviews;
              onlyReviewsRef.current = next;
              setOnlyReviews(next);
              loadRef.current();
            }}
            className={cn(
              "pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              onlyReviews
                ? "bg-foreground text-background"
                : "bg-card text-foreground",
            )}
          >
            {onlyReviews && (
              <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            )}
            Only with reviews
          </button>
        )}
        {!adding &&
          activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              data-filter={f.key}
              onClick={removeFilter}
              aria-label={`Remove filter: ${f.label}`}
              className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-semibold text-background shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {f.label}
              <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            </button>
          ))}
        <StatusPill
          loadState={loadState}
          notice={searching ? null : notice}
          adding={adding}
        />
      </div>

      {adding && (
        <LocationPicker
          title="Add a business"
          hint="Move the map so the crosshair is on the workplace."
          zoomHint="Zoom in closer so the crosshair sits on the workplace."
          closeEnough={closeEnough}
          onConfirm={confirmLocation}
          onCancel={() => setAdding(false)}
        />
      )}

      {!adding && selected && (
        <PlaceSheet
          place={selected}
          onClose={() => setSelected(null)}
          onAdd={startAdding}
        />
      )}

      {!adding && !selected && searching && (
        <SearchResultsSheet
          query={query.trim()}
          state={searchState}
          results={results ?? []}
          onPick={pickResult}
          onAdd={startAdding}
        />
      )}

      {!adding && !selected && !searching && (
        <div className="absolute bottom-8 left-4">
          <Button
            variant="outline"
            className="shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)]"
            onClick={startAdding}
          >
            <Plus strokeWidth={1.75} />
            Add a business
          </Button>
        </div>
      )}
    </div>
  );
}

function StatusPill({
  loadState,
  notice,
  adding,
}: {
  loadState: LoadState;
  notice: Notice;
  adding: boolean;
}) {
  if (adding) return null;
  if (loadState === "done" && notice === "no-reports") {
    return (
      <p
        role="status"
        className="pointer-events-auto rounded-full bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)]"
      >
        No reports here yet.{" "}
        <Link
          href="/review/new"
          className="text-brand-strong underline-offset-4 hover:underline"
        >
          Worked nearby?
        </Link>
      </p>
    );
  }
  const text =
    loadState === "error"
      ? "Couldn't load places. Try moving the map."
      : loadState === "loading"
        ? "Loading places…"
        : notice === "low-zoom"
          ? "Showing reviewed places. Zoom in to see all."
          : notice === "truncated"
            ? "Zoom in to see all places."
            : null;
  if (!text) return null;
  return (
    <p
      role="status"
      className="rounded-full bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)]"
    >
      {text}
    </p>
  );
}
