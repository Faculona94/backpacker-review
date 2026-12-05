"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { Check, Crosshair, Plus, Search, X } from "lucide-react";
import {
  type GeoJSONSource,
  GeolocateControl,
  Map as MapLibreMap,
  type MapMouseEvent,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AU_BOUNDS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { PlaceSheet, type MapPlace } from "./place-sheet";
import { SearchResultsSheet, type SearchState } from "./search-results-sheet";

// MapLibre resolves its worker at runtime, which the bundler can't see:
// point it at the worker emitted as a static asset.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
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
const TAP_TOLERANCE_PX = 12;

// Tokens from docs/design/theme.css (MapLibre paint can't read CSS vars).
const COLOR = {
  primary: "#B4501A",
  ink: "#1F1B16",
  muted: "#6B6259",
  card: "#FFFFFF",
  border: "#E3DBCF",
} as const;

type LoadState = "idle" | "loading" | "done" | "error";
type Notice = "low-zoom" | "truncated" | null;

type PlaceProps = Omit<MapPlace, "lng" | "lat">;
type BboxRow = PlaceProps & { lng: number; lat: number };

function toFeatures(rows: BboxRow[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: rows.map(({ lng, lat, ...props }) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lng, lat] },
      properties: props,
    })),
  };
}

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

  useEffect(() => {
    if (!container.current) return;
    const supabase = createClient();
    const map = new MapLibreMap({
      container: container.current,
      style: STYLE_URL,
      // Keeps zoom/center in the URL (#zoom/lat/lng): shareable and survives back.
      hash: true,
      bounds: [
        [AU_BOUNDS.minLng, AU_BOUNDS.minLat],
        [AU_BOUNDS.maxLng, AU_BOUNDS.maxLat],
      ],
      maxBounds: [
        [AU_BOUNDS.minLng - 20, AU_BOUNDS.minLat - 10],
        [AU_BOUNDS.maxLng + 20, AU_BOUNDS.maxLat + 10],
      ],
      attributionControl: {
        compact: true,
        customAttribution: "Places © Foursquare (Apache 2.0)",
      },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
      "top-right",
    );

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
        const onlyReviewed = lowZoom || onlyReviewsRef.current;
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
        map.getSource<GeoJSONSource>(SOURCE)?.setData(toFeatures(data));
        setNotice(
          onlyReviewsRef.current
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
      const { x, y } = e.point;
      const box: [[number, number], [number, number]] = [
        [x - TAP_TOLERANCE_PX, y - TAP_TOLERANCE_PX],
        [x + TAP_TOLERANCE_PX, y + TAP_TOLERANCE_PX],
      ];
      // Nearest feature to the tap, not just the first one in the box.
      const distance = (f: { geometry: { type: string } }) => {
        if (f.geometry.type !== "Point") return Infinity;
        const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
        const p = map.project([lng, lat]);
        return Math.hypot(p.x - x, p.y - y);
      };
      const [feature] = map
        .queryRenderedFeatures(box, {
          layers: ["search-hits", "places", "clusters"],
        })
        .sort((a, b) => distance(a) - distance(b));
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

    map.on("mouseenter", "places", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "places", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("mouseenter", "search-hits", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "search-hits", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("mouseenter", "clusters", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "clusters", () => {
      map.getCanvas().style.cursor = "";
    });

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
        <StatusPill
          loadState={loadState}
          notice={searching ? null : notice}
          adding={adding}
        />
      </div>

      {adding && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary"
          >
            <Crosshair strokeWidth={2} className="size-10 drop-shadow" />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-2xl bg-card p-4 pb-5 shadow-[0_-4px_16px_rgba(31,27,22,0.08)]">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg leading-6 font-bold">Add a business</h2>
              <p className="text-sm text-muted-foreground">
                {closeEnough
                  ? "Move the map so the crosshair is on the workplace."
                  : "Zoom in closer so the crosshair sits on the workplace."}
              </p>
            </div>
            <Button
              size="lg"
              className="h-12 w-full"
              disabled={!closeEnough}
              onClick={confirmLocation}
            >
              Use this location
            </Button>
            <Button
              variant="ghost"
              className="self-center"
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
          </div>
        </>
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
