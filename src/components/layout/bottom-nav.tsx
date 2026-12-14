"use client";

import {
  HandHelping,
  Map as MapIcon,
  Search,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Rutas que marcan la tab como activa. */
  match: (path: string) => boolean;
};

const TABS: Tab[] = [
  {
    href: "/",
    label: "Search",
    icon: Search,
    match: (p) => p === "/" || p.startsWith("/b/"),
  },
  { href: "/map", label: "Map", icon: MapIcon, match: (p) => p === "/map" },
  {
    href: "/services",
    label: "Services",
    icon: HandHelping,
    match: (p) => p.startsWith("/services"),
  },
  {
    href: "/my-reviews",
    label: "Me",
    icon: UserRound,
    match: (p) => p.startsWith("/my-"),
  },
];

/** Navegación inferior (solo mobile). En desktop los links van en el header. */
export function BottomNav() {
  // La ruta solo se conoce en runtime: mientras tanto, sin tab activa.
  return (
    <Suspense fallback={<NavBar path={null} />}>
      <ActiveNavBar />
    </Suspense>
  );
}

function ActiveNavBar() {
  return <NavBar path={usePathname()} />;
}

function NavBar({ path }: { path: string | null }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = path !== null && match(path);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold outline-none focus-visible:bg-secondary",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon strokeWidth={1.75} className="size-6" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
