"use client";

import dynamic from "next/dynamic";

import { Spinner } from "@/components/ui/spinner";

// MapLibre needs window/WebGL: client-only.
const MapExplorer = dynamic(() => import("./map-explorer"), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-12 text-muted-foreground">
      <Spinner label="Loading map" className="size-6" />
    </div>
  ),
});

export function MapView() {
  return <MapExplorer />;
}
