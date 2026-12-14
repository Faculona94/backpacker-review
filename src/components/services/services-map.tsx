"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  COLOR,
  createBaseMap,
  nearestFeature,
  pointerOn,
  toFeatures,
} from "@/components/map/base-map";
import { LocationPicker } from "@/components/map/location-picker";
import { LISTING_PIN_MIN_ZOOM } from "@/lib/constants";
import type { ServiceListing } from "@/lib/listings";

const SOURCE = "listings";

export type Bounds = { west: number; south: number; east: number; north: number };

const pinsOf = (listings: readonly ServiceListing[]) =>
  toFeatures(listings.map(({ id, lng, lat }) => ({ id, lng, lat })));

/**
 * Mapa de /services: solo pines de avisos (nunca negocios). Misma base
 * MapLibre que /map; clusters simples y modo "Post a listing".
 */
export default function ServicesMap({
  listings,
  selectedId,
  focus,
  adding,
  onSelect,
  onBoundsChange,
  onCancelAdd,
}: {
  listings: readonly ServiceListing[];
  selectedId: string | null;
  /** Cambia `n` para volar al aviso `id` (desde el listado). */
  focus: { id: string; n: number } | null;
  adding: boolean;
  onSelect: (id: string | null) => void;
  onBoundsChange: (bounds: Bounds) => void;
  onCancelAdd: () => void;
}) {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(0);
  // Refs para que los handlers del mapa lean el valor actual.
  const onSelectRef = useRef(onSelect);
  const onBoundsRef = useRef(onBoundsChange);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onBoundsRef.current = onBoundsChange;
  }, [onSelect, onBoundsChange]);

  useEffect(() => {
    if (!container.current) return;
    const map = createBaseMap(container.current);
    mapRef.current = map;

    // Solo con el mapa cargado: si el estilo o WebGL fallan, el listado queda completo.
    const reportBounds = () => {
      if (!map.loaded() && !map.isStyleLoaded()) return;
      const b = map.getBounds();
      onBoundsRef.current({
        west: b.getWest(),
        south: b.getSouth(),
        east: b.getEast(),
        north: b.getNorth(),
      });
      setZoom(map.getZoom());
    };

    map.on("load", () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      });
      map.addLayer({
        id: "listing-clusters",
        type: "circle",
        source: SOURCE,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": COLOR.primary,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
          "circle-radius": ["step", ["get", "point_count"], 16, 20, 20, 100, 26],
        },
      });
      map.addLayer({
        id: "listing-cluster-count",
        type: "symbol",
        source: SOURCE,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 13,
        },
        paint: { "text-color": COLOR.card },
      });
      map.addLayer({
        id: "listing-pins",
        type: "circle",
        source: SOURCE,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": COLOR.primary,
          "circle-radius": 8,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: "listing-selected",
        type: "circle",
        source: SOURCE,
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-color": COLOR.ink,
          "circle-radius": 11,
          "circle-stroke-color": COLOR.card,
          "circle-stroke-width": 3,
        },
      });
      setReady(true);
      reportBounds();
    });

    map.on("moveend", reportBounds);

    map.on("click", async (e: MapMouseEvent) => {
      const feature = nearestFeature(map, e.point, [
        "listing-pins",
        "listing-clusters",
      ]);
      if (!feature || feature.geometry.type !== "Point") {
        onSelectRef.current(null);
        return;
      }
      const [lng, lat] = feature.geometry.coordinates as [number, number];
      if (feature.layer.id === "listing-clusters") {
        const source = map.getSource<GeoJSONSource>(SOURCE);
        if (!source) return;
        const nextZoom = await source.getClusterExpansionZoom(
          Number(feature.properties.cluster_id),
        );
        map.easeTo({ center: [lng, lat], zoom: nextZoom });
        return;
      }
      onSelectRef.current(String(feature.properties.id));
    });

    pointerOn(map, ["listing-pins", "listing-clusters"]);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.getSource<GeoJSONSource>(SOURCE)?.setData(pinsOf(listings));
  }, [ready, listings]);

  useEffect(() => {
    if (!ready) return;
    mapRef.current?.setFilter("listing-selected", [
      "==",
      ["get", "id"],
      selectedId ?? "",
    ]);
  }, [ready, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    const target = focus && listings.find((l) => l.id === focus.id);
    if (!map || !target) return;
    map.flyTo({
      center: [target.lng, target.lat],
      zoom: Math.max(map.getZoom(), 13),
    });
  }, [focus, listings]);

  const confirmLocation = () => {
    const map = mapRef.current;
    if (!map) return;
    const { lng, lat } = map.getCenter();
    router.push(`/services/new?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`);
  };

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {adding && (
        <LocationPicker
          title="Post a listing"
          hint="Put the crosshair on your town or suburb, not your home address."
          zoomHint="Zoom in to your town or suburb."
          closeEnough={zoom >= LISTING_PIN_MIN_ZOOM}
          onConfirm={confirmLocation}
          onCancel={onCancelAdd}
        />
      )}
    </div>
  );
}
