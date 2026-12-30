import { LocateFixed } from "lucide-react";

import { TrackedLink } from "@/components/analytics/tracked-link";
import { cn } from "@/lib/utils";

/** Atajos al mapa con su filtro (ver `src/lib/map-filters.ts`). */
const CHIPS = [
  { slug: "near_me", label: "Near me", href: "/map?near=1", icon: LocateFixed },
  { slug: "counts_88", label: "Counts for 88 days", href: "/map?counts88=1" },
  { slug: "farm", label: "Farm work", href: "/map?group=farm" },
  { slug: "winery", label: "Wineries", href: "/map?group=winery" },
  { slug: "hospitality", label: "Hospitality", href: "/map?group=hospitality" },
  { slug: "hostel", label: "Hostels", href: "/map?group=hostel" },
] as const;

export function QuickChips() {
  return (
    <section aria-label="Explore the map" className="flex flex-col gap-2.5">
      <ul className="flex flex-wrap gap-2">
        {CHIPS.map((chip) => {
          const Icon = "icon" in chip ? chip.icon : null;
          return (
            <li key={chip.slug}>
              <TrackedLink
                href={chip.href}
                event="home_chip_click"
                properties={{ chip: chip.slug }}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  Icon
                    ? "bg-foreground text-background hover:bg-foreground/90"
                    : "border border-border bg-card hover:border-input",
                )}
              >
                {Icon && <Icon strokeWidth={1.75} className="size-4" aria-hidden="true" />}
                {chip.label}
              </TrackedLink>
            </li>
          );
        })}
      </ul>
      <p className="text-xs font-medium text-muted-foreground">
        Facts, not names · Built with Fair Work info
      </p>
    </section>
  );
}
