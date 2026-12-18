import Link from "next/link";

/**
 * Columna derecha de la home desktop: acceso al mapa. Ilustración estática
 * (sin MapLibre) hasta la Fase 8.8, que la reemplaza por el preview real.
 */
export function MapCard() {
  return (
    <Link
      href="/map"
      className="relative block h-[460px] overflow-hidden rounded-3xl border border-border bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <svg
        viewBox="0 0 480 460"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full text-card"
        aria-hidden="true"
      >
        <g fill="none" stroke="currentColor" strokeLinecap="round">
          <path d="M0 120 C120 90 200 160 300 130 S440 80 480 110" strokeWidth="6" />
          <path d="M60 0 C90 120 70 260 130 460" strokeWidth="4" />
          <path d="M0 310 C140 290 260 350 480 300" strokeWidth="4" />
          <path d="M330 0 C310 140 360 260 340 460" strokeWidth="3" />
        </g>
        {[
          [106, 170],
          [278, 90],
          [317, 245],
          [173, 290],
        ].map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="13"
            className="fill-primary stroke-card"
            strokeWidth="3"
          />
        ))}
      </svg>
      <span className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3.5 shadow-card">
        <span className="flex flex-col">
          <span className="text-[15px] font-bold">Explore workplaces on the map</span>
          <span className="text-xs font-medium text-muted-foreground">
            Farms, cafés and hostels across Australia
          </span>
        </span>
        <span className="text-sm font-bold whitespace-nowrap text-brand-strong">Open map →</span>
      </span>
    </Link>
  );
}
