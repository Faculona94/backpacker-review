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
import { AU_BOUNDS, MAP_GROUPS } from "@/lib/constants";
import {
  groupPatterns,
  mapFiltersQuery,
  parseMapFilters,
  type MapFilters,
} from "@/lib/map-filters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import {
  COLOR,
  createBaseMap,
  PANEL_SHADOW,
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
type Notice = "low-zoom" | "truncated" | null;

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
  // Filtros de la URL (?group, ?counts88, ?reviewed; ?near solo centra al
  // cargar). El ref deja que el load del effect lea el valor actual. El
  // componente es client-only (ssr: false), así que window está disponible.
  const [initial] = useState(() =>
    parseMapFilters(new URLSearchParams(window.location.search)),
  );
  const [filters, setFilters] = useState<MapFilters>({ ...initial, near: false });
  const filtersRef = useRef(filters);
  const loadRef = useRef<() => void>(() => {});
  // Hay algún pin con reseñas en la vista (si no: "No reports here yet").
  const [hasReviews, setHasReviews] = useState(true);
  // "Find in this area": resultados del área visible (null = sin búsqueda).
  const [query, setQuery] = useState("");
  const queryRef = useRef("");
  const [results, setResults] = useState<MapPlace[] | null>(null);
  const [searchState, setSearchState] = useState<SearchState>("done");
  const searchRef = useRef<() => void>(() => {});
  const searching = query.trim().length >= MIN_QUERY_CHARS;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const supabase = createClient();
    const map = createBaseMap(container.current, {
      hash: true,
      locate: initial.near,
    });
    mapRef.current = map;
    // ?near=1 es de una sola vez: se saca de la URL para no volver a pedir la
    // ubicación al recargar.
    if (initial.near) syncUrl(filtersRef.current);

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
      const { group, counts88, reviewed } = filtersRef.current;
      const { data, error } = await supabase
        .rpc("businesses_in_bbox", {
          ...visibleBbox(),
          only_reviewed: reviewed,
          max_results: SEARCH_LIMIT,
          q: term,
          category_patterns: groupPatterns(group) ?? undefined,
          counts_88: counts88,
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
        const { group, counts88, reviewed } = filtersRef.current;
        setLoadState("loading");
        const { data, error } = await supabase
          .rpc("businesses_in_bbox", {
            ...visibleBbox(),
            only_reviewed: lowZoom || reviewed,
            max_results: MAX_RESULTS,
            category_patterns: groupPatterns(group) ?? undefined,
            counts_88: counts88,
          })
          .abortSignal(current.signal);
        if (current.signal.aborted) return;
        if (error) {
          setLoadState("error");
          return;
        }
        map.getSource<GeoJSONSource>(SOURCE)?.setData(toFeatures(data));
        setHasReviews(data.some((place) => place.review_count > 0));
        setNotice(
          reviewed || counts88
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
    // initial se fija en el primer render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateFilters = (next: MapFilters) => {
    filtersRef.current = next;
    setFilters(next);
    syncUrl(next);
    loadRef.current();
    if (queryRef.current.trim().length >= MIN_QUERY_CHARS) searchRef.current();
  };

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

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-4 pr-16">
        {!adding && (
          <label className="pointer-events-auto flex h-11 w-full items-center lg:max-w-md gap-2 rounded-full bg-card px-4 shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)] focus-within:ring-[3px] focus-within:ring-ring/50">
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
            aria-pressed={filters.reviewed}
            onClick={() =>
              updateFilters({ ...filters, reviewed: !filters.reviewed })
            }
            className={cn(
              "pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              filters.reviewed
                ? "bg-foreground text-background"
                : "bg-card text-foreground",
            )}
          >
            {filters.reviewed && (
              <Check strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
            )}
            Only with reviews
          </button>
        )}
        {!adding && filters.group && (
          <FilterChip
            label={MAP_GROUPS.find((g) => g.value === filters.group)?.label ?? ""}
            onRemove={() => updateFilters({ ...filters, group: null })}
          />
        )}
        {!adding && filters.counts88 && (
          <FilterChip
            label="Counts for 88 days"
            onRemove={() => updateFilters({ ...filters, counts88: false })}
          />
        )}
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
        <div className="absolute inset-x-4 bottom-8 flex flex-col items-start gap-3 sm:right-auto sm:w-80">
          {loadState === "done" && !hasReviews && (
            <div
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3",
                PANEL_SHADOW,
              )}
            >
              <p className="text-sm font-semibold">
                No reports here yet. Worked nearby?
              </p>
              <Link
                href="/review/new"
                className="shrink-0 text-sm font-bold whitespace-nowrap text-brand-strong outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Add a review →
              </Link>
            </div>
          )}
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

/** Filtro activo (desde la URL): toca para quitarlo. */
function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Remove filter: ${label}`}
      onClick={onRemove}
      className={cn(
        "pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground pr-3 pl-4 text-xs font-semibold text-background outline-none hover:bg-foreground/90 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        PANEL_SHADOW,
      )}
    >
      {label}
      <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
    </button>
  );
}

/** Filtros → query string, sin tocar el #zoom/lat/lng del mapa. */
function syncUrl(filters: MapFilters) {
  const { pathname, hash } = window.location;
  window.history.replaceState(
    window.history.state,
    "",
    `${pathname}${mapFiltersQuery(filters)}${hash}`,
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
