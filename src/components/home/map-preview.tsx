"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSyncExternalStore } from "react";

// MapLibre (WebGL) solo en el cliente y solo en desktop: en mobile este bloque
// está oculto y no queremos bajar la librería.
const MiniMap = dynamic(() => import("./mini-map"), { ssr: false });

const DESKTOP = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** Preview del mapa en la home desktop, con pines de los negocios reseñados. */
export function MapPreview() {
  const isDesktop = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );

  return (
    <div className="relative min-h-[400px] overflow-hidden rounded-3xl border border-border bg-[#EDE5D8]">
      {isDesktop && <MiniMap />}
      <Link
        href="/map"
        className="absolute inset-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        aria-label="Open the map"
      />
      <Link
        href="/map"
        tabIndex={-1}
        className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3.5 shadow-card"
      >
        <span className="flex flex-col">
          <span className="text-[15px] font-bold">Explore workplaces near you</span>
          <span className="text-xs font-medium text-muted-foreground">
            Farms, cafés and hostels across Australia
          </span>
        </span>
        <span className="text-sm font-bold whitespace-nowrap text-brand-strong">
          Open map →
        </span>
      </Link>
    </div>
  );
}
