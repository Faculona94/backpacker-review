/**
 * Filtros del mapa que llegan por query string desde los chips de la home
 * (Fase 8.8): `?group=farm|hospitality|hostel`, `?counts88=1`, `?reviewed=1`,
 * `?near=1`. `businesses.category` es la categoría hoja de Foursquare (texto
 * libre), así que los grupos se resuelven acá.
 */

export const MAP_GROUPS = [
  { value: "farm", label: "Farm work" },
  { value: "hospitality", label: "Hospitality" },
  { value: "hostel", label: "Hostels" },
] as const;
export type MapGroup = (typeof MAP_GROUPS)[number]["value"];

export type MapFilters = {
  group: MapGroup | null;
  counts88: boolean;
  reviewed: boolean;
  near: boolean;
};

const FARM = new Set([
  "Farm",
  "Orchard",
  "Vineyard",
  "Agriculture and Forestry Service",
]);

/** Comida y bebida servida (no retail): cafés, restaurantes, bares, pubs… */
const HOSPITALITY =
  /restaurant|caf[eé]|coffee|\bbar\b|pub|bakery|pizzeria|joint|bistro|diner|brewery|steakhouse|tea (room|house)|juice bar|food (truck|court|stand)|snack place|sandwich|dessert|ice cream|gelato|donut|breakfast|beer garden|lounge|speakeasy|dining and drinking|winery|distillery/i;

export function matchesGroup(category: string | null, group: MapGroup): boolean {
  if (!category) return false;
  switch (group) {
    case "farm":
      return FARM.has(category);
    case "hostel":
      return category === "Hostel";
    case "hospitality":
      return HOSPITALITY.test(category);
  }
}

const isGroup = (v: string | null): v is MapGroup =>
  MAP_GROUPS.some((g) => g.value === v);

export function parseMapFilters(params: URLSearchParams): MapFilters {
  const group = params.get("group");
  return {
    group: isGroup(group) ? group : null,
    counts88: params.get("counts88") === "1",
    reviewed: params.get("reviewed") === "1",
    near: params.get("near") === "1",
  };
}

export function groupLabel(group: MapGroup): string {
  return MAP_GROUPS.find((g) => g.value === group)?.label ?? group;
}
