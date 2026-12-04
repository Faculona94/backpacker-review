"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { Check, Crosshair, Plus } from "lucide-react";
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

// MapLibre resolves its worker at runtime, which the bundler can't see:
// point it at the worker emitted as a static asset.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const SOURCE = "places";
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

    const load = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        controller?.abort();
        const current = new AbortController();
        controller = current;
        const b = map.getBounds();
        const lowZoom = map.getZoom() < ALL_PLACES_ZOOM;
        const onlyReviewed = lowZoom || onlyReviewsRef.current;
        setLoadState("loading");
        const { data, error } = await supabase
          .rpc("businesses_in_bbox", {
            min_lng: Math.max(b.getWest(), AU_BOUNDS.minLng),
            min_lat: Math.max(b.getSouth(), AU_BOUNDS.minLat),
            max_lng: Math.min(b.getEast(), AU_BOUNDS.maxLng),
            max_lat: Math.min(b.getNorth(), AU_BOUNDS.maxLat),
            only_reviewed: onlyReviewed,
            max_results: MAX_RESULTS,
          })
          .abortSignal(current.signal);
        if (current.signal.aborted) return;
        if (error) {
          setLoadState("error");
          return;
        }
        map.getSource<GeoJSONSource>(SOURCE)?.setData({
          type: "FeatureCollection",
          features: data.map(({ lng, lat, ...props }) => ({
            type: "Feature",
            geometry: { type: "Point", coordinates: [lng, lat] },
            properties: props,
          })),
        });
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
      load();
    });

    map.on("moveend", () => {
      setZoom(map.getZoom());
      load();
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
        .queryRenderedFeatures(box, { layers: ["places", "clusters"] })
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
      setSelected({ ...(feature.properties as PlaceProps), lng, lat });
    });

    map.on("mouseenter", "places", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "places", () => {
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
        <StatusPill loadState={loadState} notice={notice} adding={adding} />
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

      {!adding && !selected && (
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
