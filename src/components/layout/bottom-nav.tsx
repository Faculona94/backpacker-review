"use client";

import {
  HandHelping,
  House,
  Map as MapIcon,
  Plus,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Rutas que marcan la tab como activa. */
  match: (path: string) => boolean;
  /** Botón central destacado (sin texto visible). */
  cta?: boolean;
};

const TABS: Tab[] = [
  {
    href: "/",
    label: "Explore",
    icon: House,
    match: (p) => p === "/" || (p.startsWith("/b/") && !p.endsWith("/review")),
  },
  { href: "/map", label: "Map", icon: MapIcon, match: (p) => p === "/map" },
  {
    href: "/review/new",
    label: "Write a review",
    icon: Plus,
    cta: true,
    match: (p) => p === "/review/new" || p.endsWith("/review"),
  },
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
      <ul className="grid h-16 grid-cols-5">
        {TABS.map(({ href, label, icon: Icon, match, cta }) => {
          const active = path !== null && match(path);
          if (cta) {
            return (
              <li key={href} className="flex items-center justify-center">
                <Link
                  href={href}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  onClick={() => track("review_cta_click", { placement: "nav" })}
                  className="-mt-4 flex size-[52px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_4px_12px_rgba(180,80,26,0.35)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <Icon strokeWidth={2.25} className="size-6" aria-hidden="true" />
                </Link>
              </li>
            );
          }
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
