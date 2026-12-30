import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MAP_GROUPS } from "./constants";
import {
  groupOf,
  groupPatterns,
  mapFiltersQuery,
  matchesPattern,
  NO_MAP_FILTERS,
  parseMapFilters,
} from "./map-filters";

const parse = (qs: string) => parseMapFilters(new URLSearchParams(qs));

describe("parseMapFilters", () => {
  it("sin params → sin filtros", () => {
    assert.deepEqual(parse(""), NO_MAP_FILTERS);
  });

  it("lee cada param de los chips", () => {
    assert.deepEqual(parse("group=farm&counts88=1&reviewed=1&near=1"), {
      group: "farm",
      counts88: true,
      reviewed: true,
      near: true,
    });
  });

  it("ignora valores desconocidos", () => {
    assert.deepEqual(parse("group=mines&counts88=yes&reviewed=0&near=true"), NO_MAP_FILTERS);
  });
});

describe("mapFiltersQuery", () => {
  it("sin filtros → vacío", () => {
    assert.equal(mapFiltersQuery(NO_MAP_FILTERS), "");
  });

  it("ida y vuelta, sin near", () => {
    const filters = parse("group=hostel&counts88=1&reviewed=1&near=1");
    const query = mapFiltersQuery(filters);
    assert.equal(query, "?group=hostel&counts88=1&reviewed=1");
    assert.deepEqual(parse(query.slice(1)), { ...filters, near: false });
  });
});

describe("matchesPattern", () => {
  it("se comporta como ILIKE", () => {
    assert.equal(matchesPattern("Farm", "Farm"), true);
    assert.equal(matchesPattern("farm", "Farm"), true);
    assert.equal(matchesPattern("Farmers Market", "Farm"), false);
    assert.equal(matchesPattern("Thai Restaurant", "%Restaurant"), true);
    assert.equal(matchesPattern("Restaurant Supply", "%Restaurant"), false);
    assert.equal(matchesPattern("Cafe, Coffee, and Tea House", "%Cafe%"), true);
  });
});

describe("grupos del mapa (categorías reales de la tabla)", () => {
  const cases: [string, string | null][] = [
    ["Farm", "farm"],
    ["Agriculture and Forestry Service", "farm"],
    ["Winery", "winery"],
    ["Vineyard", "winery"],
    ["Cidery", "winery"],
    ["Hostel", "hostel"],
    ["Café", "hospitality"],
    ["Coffee Shop", "hospitality"],
    ["Cafe, Coffee, and Tea House", "hospitality"],
    ["Restaurant", "hospitality"],
    ["Chinese Restaurant", "hospitality"],
    ["Pub", "hospitality"],
    ["Irish Pub", "hospitality"],
    ["Bar", "hospitality"],
    ["Wine Bar", "hospitality"],
    ["Hotel", "hospitality"],
    ["Motel", "hospitality"],
    ["Bakery", "hospitality"],
    ["Fish and Chips Shop", "hospitality"],
    ["Burger Joint", "hospitality"],
    ["Brewery", "hospitality"],
    ["Ice Cream Parlor", "hospitality"],
    ["Meadery", "winery"],
    ["Grocery Store", null],
    ["Supermarket", null],
    ["Liquor Store", null],
    ["Butcher", null],
    ["Department Store", null],
    ["Campground", null],
    ["Farmers Market", null],
    ["Hotel Pool", null],
    ["Amusement Park", null],
  ];
  for (const [category, group] of cases) {
    it(`${category} → ${group ?? "ninguno"}`, () => {
      assert.equal(groupOf(category), group);
    });
  }

  it("ninguna categoría de la muestra cae en dos grupos", () => {
    for (const [category] of cases) {
      const hits = MAP_GROUPS.filter((g) =>
        g.categoryPatterns.some((p) => matchesPattern(category, p)),
      );
      assert.ok(hits.length <= 1, category);
    }
  });

  it("groupPatterns devuelve los patrones del grupo o null", () => {
    assert.deepEqual(groupPatterns("hostel"), ["Hostel"]);
    assert.equal(groupPatterns(null), null);
  });
});
