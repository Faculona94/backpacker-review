import Link from "next/link";

/**
 * Preview del mapa en la home desktop. Placeholder estático (decorativo) hasta
 * la Fase 8.8, que lo reemplaza por los pines reales.
 */
export function MapPreview() {
  return (
    <Link
      href="/map"
      className="relative block min-h-[400px] overflow-hidden rounded-3xl border border-border bg-[#EDE5D8] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <svg
        viewBox="0 0 480 420"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <path d="M0 120 C120 90 200 160 300 130 S440 80 480 110" fill="none" stroke="#fff" strokeWidth="6" />
        <path d="M60 0 C90 120 70 260 130 420" fill="none" stroke="#fff" strokeWidth="4" />
        <path d="M0 300 C140 280 260 340 480 290" fill="none" stroke="#fff" strokeWidth="4" />
        <path d="M330 0 C310 140 360 260 340 420" fill="none" stroke="#fff" strokeWidth="3" />
        {[
          [106, 160],
          [278, 84],
          [317, 235],
          [173, 277],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="14" fill="#B4501A" stroke="#fff" strokeWidth="3" />
        ))}
      </svg>
      <span className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3.5 shadow-card">
        <span className="flex flex-col">
          <span className="text-[15px] font-bold">Explore workplaces near you</span>
          <span className="text-xs font-medium text-muted-foreground">
            Farms, cafés and hostels across Australia
          </span>
        </span>
        <span className="text-sm font-bold whitespace-nowrap text-brand-strong">Open map →</span>
      </span>
    </Link>
  );
}
