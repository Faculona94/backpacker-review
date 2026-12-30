// Base compartida de los mapas MapLibre: /map (empleadores) y /services
// (avisos). Cada mapa agrega sus propias fuentes y capas encima.

import {
  GeolocateControl,
  Map as MapLibreMap,
  type MapGeoJSONFeature,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";

import { AU_BOUNDS } from "@/lib/constants";

// MapLibre resolves its worker at runtime, which the bundler can't see:
// point it at the worker emitted as a static asset.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const TAP_TOLERANCE_PX = 12;

// Tokens from docs/design/theme.css (MapLibre paint can't read CSS vars).
export const COLOR = {
  primary: "#B4501A",
  ink: "#1F1B16",
  muted: "#6B6259",
  card: "#FFFFFF",
  border: "#E3DBCF",
} as const;

export const PANEL_SHADOW =
  "shadow-[0_1px_2px_rgba(31,27,22,0.06),0_4px_16px_rgba(31,27,22,0.06)]";

type BaseMapOptions = {
  /** Zoom/centro en la URL (#zoom/lat/lng). */
  hash?: boolean;
  /** Centrar en el usuario al cargar (`/map?near=1`). */
  locate?: boolean;
  /** false = preview fijo: sin gestos ni controles de navegación. */
  interactive?: boolean;
};

/** Mapa de Australia con estilo OpenFreeMap, controles y atribución. */
export function createBaseMap(
  container: HTMLElement,
  { hash = false, locate = false, interactive = true }: BaseMapOptions = {},
): MapLibreMap {
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    // Keeps zoom/center in the URL (#zoom/lat/lng): shareable and survives back.
    hash,
    interactive,
    bounds: [
      [AU_BOUNDS.minLng, AU_BOUNDS.minLat],
      [AU_BOUNDS.maxLng, AU_BOUNDS.maxLat],
    ],
    maxBounds: [
      [AU_BOUNDS.minLng - 20, AU_BOUNDS.minLat - 10],
      [AU_BOUNDS.maxLng + 20, AU_BOUNDS.maxLat + 10],
    ],
    // OpenStreetMap / OpenFreeMap vienen del estilo.
    attributionControl: {
      compact: true,
      customAttribution: "Places © Foursquare (Apache 2.0)",
    },
  });
  if (!interactive) return map;
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  const geolocate = new GeolocateControl({
    positionOptions: { enableHighAccuracy: true },
  });
  map.addControl(geolocate, "top-right");
  if (locate) map.once("load", () => geolocate.trigger());
  return map;
}

/** Filas con coordenadas → GeoJSON (el resto de las columnas van a properties). */
export function toFeatures<T extends { lng: number; lat: number }>(
  rows: readonly T[],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: rows.map(({ lng, lat, ...props }) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lng, lat] },
      properties: props,
    })),
  };
}

/** Feature más cercana al toque (no la primera de la caja) en esas capas. */
export function nearestFeature(
  map: MapLibreMap,
  point: { x: number; y: number },
  layers: string[],
): MapGeoJSONFeature | undefined {
  const { x, y } = point;
  const box: [[number, number], [number, number]] = [
    [x - TAP_TOLERANCE_PX, y - TAP_TOLERANCE_PX],
    [x + TAP_TOLERANCE_PX, y + TAP_TOLERANCE_PX],
  ];
  const distance = (f: { geometry: { type: string } }) => {
    if (f.geometry.type !== "Point") return Infinity;
    const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
    const p = map.project([lng!, lat!]);
    return Math.hypot(p.x - x, p.y - y);
  };
  return map
    .queryRenderedFeatures(box, { layers })
    .sort((a, b) => distance(a) - distance(b))[0];
}

/** Cursor de mano sobre las capas clickeables. */
export function pointerOn(map: MapLibreMap, layers: string[]) {
  for (const id of layers) {
    map.on("mouseenter", id, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", id, () => {
      map.getCanvas().style.cursor = "";
    });
  }
}
