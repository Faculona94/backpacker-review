// Avisos de servicios (Fase 10): helpers puros, sin imports de server.

import {
  LISTING_CATEGORIES,
  LISTING_RENEW_WINDOW_DAYS,
} from "@/lib/constants";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Columnas públicas de un aviso (`contact` es null si no hay sesión). */
export type ServiceListing = {
  id: string;
  title: string;
  description: string;
  category: string;
  contact: string | null;
  locality: string | null;
  region: string;
  lat: number;
  lng: number;
  created_at: string;
  expires_at: string;
};

export function listingCategoryLabel(slug: string): string {
  return LISTING_CATEGORIES.find((c) => c.value === slug)?.label ?? "Other";
}

export function isExpired(expiresAt: string, now = Date.now()): boolean {
  return new Date(expiresAt).getTime() <= now;
}

/** "Renew" en los últimos días o ya vencido; nunca si está oculto o removido. */
export function canRenew(
  listing: { status: string; expires_at: string },
  now = Date.now(),
): boolean {
  if (listing.status !== "published" && listing.status !== "held") return false;
  return (
    new Date(listing.expires_at).getTime() - now <=
    LISTING_RENEW_WINDOW_DAYS * DAY_MS
  );
}
