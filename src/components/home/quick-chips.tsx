import { Navigation } from "lucide-react";

import { TrackedLink } from "@/components/analytics/tracked-link";

/** Accesos rápidos de la home: cada uno abre el mapa con un filtro (Fase 8.8). */
const CHIPS = [
  { id: "farm", label: "Farm work", href: "/map?group=farm" },
  { id: "hospitality", label: "Hospitality", href: "/map?group=hospitality" },
  { id: "hostel", label: "Hostels", href: "/map?group=hostel" },
  { id: "counts88", label: "Counts for 88 days", href: "/map?counts88=1" },
] as const;

const chipClass =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function QuickChips() {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Quick filters">
      <li>
        <TrackedLink
          href="/map?near=1"
          event="home_chip_click"
          properties={{ chip: "near" }}
          className={`${chipClass} bg-foreground text-background`}
        >
          <Navigation strokeWidth={1.75} className="size-4" aria-hidden="true" />
          Near me
        </TrackedLink>
      </li>
      {CHIPS.map((chip) => (
        <li key={chip.id}>
          <TrackedLink
            href={chip.href}
            event="home_chip_click"
            properties={{ chip: chip.id }}
            className={`${chipClass} border border-border bg-card text-foreground hover:bg-muted`}
          >
            {chip.label}
          </TrackedLink>
        </li>
      ))}
    </ul>
  );
}
