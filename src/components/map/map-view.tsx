"use client";

import dynamic from "next/dynamic";

// MapLibre needs window/WebGL: client-only.
const MapExplorer = dynamic(() => import("./map-explorer"), {
  ssr: false,
  loading: () => (
    <p className="p-4 text-sm text-muted-foreground">Loading map…</p>
  ),
});

export function MapView() {
  return <MapExplorer />;
}
