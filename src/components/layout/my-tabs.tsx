import Link from "next/link";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/my-reviews", label: "Reviews" },
  { href: "/my-listings", label: "Listings" },
] as const;

/** Switch "Reviews | Listings" entre My reviews y My listings. */
export function MyTabs({ active }: { active: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="My content" className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === active ? "page" : undefined}
          className={cn(
            "flex h-10 items-center justify-center rounded-full text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            t.href === active
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
