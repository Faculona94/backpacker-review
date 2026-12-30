"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";

/** MapLibre pesa: solo se baja en desktop, donde se ve esta columna. */
const DESKTOP = "(min-width: 1024px)";

const MapPreview = dynamic(() => import("./map-preview"), { ssr: false });

/**
 * Columna derecha de la home desktop: preview del mapa (solo pines con
 * reseñas) y acceso a /map. Hasta que carga queda una ilustración sin pines
 * (no simula reseñas que no hay).
 */
export function MapCard() {
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP);
    const update = () => {
      if (media.matches) setDesktop(true);
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className="flex h-[460px] flex-col overflow-hidden rounded-3xl border border-border bg-card">
      <div className="relative flex-1 bg-muted">
        <Illustration />
        {desktop && <MapPreview />}
        {/* El mapa no es interactivo: todo el área lleva a /map (debajo de la atribución). */}
        <Link
          href="/map"
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 z-[1]"
        />
      </div>
      <Link
        href="/map"
        className="flex items-center justify-between gap-3 px-4 py-3.5 outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <span className="flex flex-col">
          <span className="text-[15px] font-bold">Explore workplaces on the map</span>
          <span className="text-xs font-medium text-muted-foreground">
            Farms, cafés and hostels across Australia
          </span>
        </span>
        <span className="text-sm font-bold whitespace-nowrap text-brand-strong">Open map →</span>
      </Link>
    </div>
  );
}

function Illustration() {
  return (
    <svg
      viewBox="0 0 480 400"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full text-card"
      aria-hidden="true"
    >
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M0 120 C120 90 200 160 300 130 S440 80 480 110" strokeWidth="6" />
        <path d="M60 0 C90 120 70 260 130 400" strokeWidth="4" />
        <path d="M0 310 C140 290 260 350 480 300" strokeWidth="4" />
        <path d="M330 0 C310 140 360 260 340 400" strokeWidth="3" />
      </g>
    </svg>
  );
}
