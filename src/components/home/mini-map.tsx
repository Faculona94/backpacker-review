"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useEffect, useRef } from "react";

import { COLOR, toFeatures } from "@/components/map/base-map";
import { AU_BOUNDS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const MAX_PINS = 500;

/**
 * Preview del mapa para la home desktop: no interactivo, solo los negocios con
 * reseñas. Se carga con `dynamic` y únicamente en desktop (ver MapPreview).
 */
export default function MiniMap() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    let cancelled = false;
    let remove = () => {};

    (async () => {
      const { AttributionControl, Map: MapLibreMap } =
        await import("maplibre-gl");
      if (cancelled || !container.current) return;
      const map = new MapLibreMap({
        container: container.current,
        style: STYLE_URL,
        interactive: false,
        bounds: [
          [AU_BOUNDS.minLng, AU_BOUNDS.minLat],
          [AU_BOUNDS.maxLng, AU_BOUNDS.maxLat],
        ],
        fitBoundsOptions: { padding: 24 },
        attributionControl: false,
      });
      // Arriba a la derecha: abajo queda la tarjeta "Explore workplaces".
      map.addControl(
        new AttributionControl({
          compact: true,
          customAttribution: "Places © Foursquare (Apache 2.0)",
        }),
        "top-right",
      );
      remove = () => map.remove();
      // Se registra antes del fetch: `load` puede dispararse mientras tanto.
      const loaded = new Promise<void>((resolve) =>
        map.once("load", () => resolve()),
      );

      const { data } = await createClient().rpc("businesses_in_bbox", {
        min_lng: AU_BOUNDS.minLng,
        min_lat: AU_BOUNDS.minLat,
        max_lng: AU_BOUNDS.maxLng,
        max_lat: AU_BOUNDS.maxLat,
        only_reviewed: true,
        max_results: MAX_PINS,
      });
      await loaded;
      if (cancelled) return;
      map.addSource("reviewed", {
        type: "geojson",
        data: toFeatures(data ?? []),
      });
      map.addLayer({
        id: "reviewed",
        type: "circle",
        source: "reviewed",
        paint: {
          "circle-color": COLOR.primary,
          "circle-radius": 7,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
        },
      });
    })();

    return () => {
      cancelled = true;
      remove();
    };
  }, []);

  // maplibregl-map fuerza `position: relative`: el posicionado va en el wrapper.
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <div ref={container} className="size-full" />
    </div>
  );
}
