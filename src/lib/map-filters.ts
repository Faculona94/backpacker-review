import { MAP_GROUPS, type MapGroup } from "@/lib/constants";

/**
 * Filtros de `/map` que llegan por query string (chips de la home):
 * `?group=farm|winery|hospitality|hostel`, `?counts88=1`, `?reviewed=1`, `?near=1`.
 * `near` es una acción de una sola vez (centrar en el usuario), no un filtro.
 */
export type MapFilters = {
  group: MapGroup | null;
  counts88: boolean;
  reviewed: boolean;
  near: boolean;
};

export const NO_MAP_FILTERS: MapFilters = {
  group: null,
  counts88: false,
  reviewed: false,
  near: false,
};

const isGroup = (value: string | null): value is MapGroup =>
  MAP_GROUPS.some((g) => g.value === value);

/** Query string → filtros. Valores desconocidos se ignoran. */
export function parseMapFilters(params: URLSearchParams): MapFilters {
  const group = params.get("group");
  return {
    group: isGroup(group) ? group : null,
    counts88: params.get("counts88") === "1",
    reviewed: params.get("reviewed") === "1",
    near: params.get("near") === "1",
  };
}

/**
 * Filtros → query string ("" sin filtros, si no "?group=farm&…"). Sin `near`:
 * al recargar no debe volver a pedir la ubicación.
 */
export function mapFiltersQuery(filters: MapFilters): string {
  const params = new URLSearchParams();
  if (filters.group) params.set("group", filters.group);
  if (filters.counts88) params.set("counts88", "1");
  if (filters.reviewed) params.set("reviewed", "1");
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Patrones ILIKE del grupo para el RPC del mapa (null = sin filtro). */
export function groupPatterns(group: MapGroup | null): string[] | null {
  const def = MAP_GROUPS.find((g) => g.value === group);
  return def ? [...def.categoryPatterns] : null;
}

/** Igual que `category ILIKE pattern` en Postgres (solo usa `%`). */
export function matchesPattern(category: string, pattern: string): boolean {
  const escaped = pattern
    .split("%")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\_]/g, (c) => (c === "_" ? "." : `\\${c}`)))
    .join(".*");
  return new RegExp(`^${escaped}$`, "i").test(category);
}

/** Grupo de una categoría de Foursquare, o null si no entra en ninguno. */
export function groupOf(category: string): MapGroup | null {
  const hit = MAP_GROUPS.find((g) =>
    g.categoryPatterns.some((p) => matchesPattern(category, p)),
  );
  return hit?.value ?? null;
}
