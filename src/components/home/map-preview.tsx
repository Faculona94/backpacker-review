"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef } from "react";

import { COLOR, createBaseMap, toFeatures } from "@/components/map/base-map";
import { AU_BOUNDS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

const SOURCE = "reviewed";

/**
 * Preview fijo de la home desktop: Australia con los negocios que tienen
 * reseñas. Sin gestos ni controles; el click lo toma el link de encima.
 */
export default function MapPreview() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    const controller = new AbortController();
    const map = createBaseMap(container.current, { interactive: false });

    map.on("load", async () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: SOURCE,
        type: "circle",
        source: SOURCE,
        paint: {
          "circle-color": COLOR.primary,
          "circle-radius": 6,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
        },
      });
      const { data } = await createClient()
        .rpc("businesses_in_bbox", {
          min_lng: AU_BOUNDS.minLng,
          min_lat: AU_BOUNDS.minLat,
          max_lng: AU_BOUNDS.maxLng,
          max_lat: AU_BOUNDS.maxLat,
          only_reviewed: true,
        })
        .abortSignal(controller.signal);
      if (data) map.getSource<GeoJSONSource>(SOURCE)?.setData(toFeatures(data));
    });

    return () => {
      controller.abort();
      map.remove();
    };
  }, []);

  return <div ref={container} className="absolute inset-0" />;
}
