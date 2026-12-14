import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { matchesGroup, parseMapFilters } from "./map-filters";

describe("parseMapFilters", () => {
  it("reads the home chips' params", () => {
    assert.deepEqual(parseMapFilters(new URLSearchParams("group=farm&counts88=1")), {
      group: "farm",
      counts88: true,
      reviewed: false,
      near: false,
    });
  });

  it("ignores unknown groups and values", () => {
    assert.deepEqual(parseMapFilters(new URLSearchParams("group=mines&reviewed=yes")), {
      group: null,
      counts88: false,
      reviewed: false,
      near: false,
    });
  });
});

describe("matchesGroup", () => {
  it("farm: farms, orchards and vineyards, not farmers markets", () => {
    assert.equal(matchesGroup("Farm", "farm"), true);
    assert.equal(matchesGroup("Vineyard", "farm"), true);
    assert.equal(matchesGroup("Farmers Market", "farm"), false);
  });

  it("hospitality: cafés, restaurants, bars and pubs, not retail or lodging", () => {
    for (const c of ["Café", "Coffee Shop", "Thai Restaurant", "Bar", "Pub", "Burger Joint", "Bakery"]) {
      assert.equal(matchesGroup(c, "hospitality"), true, c);
    }
    for (const c of ["Liquor Store", "Hotel", "Supermarket", "Barber", "Farm"]) {
      assert.equal(matchesGroup(c, "hospitality"), false, c);
    }
  });

  it("hostel: only hostels", () => {
    assert.equal(matchesGroup("Hostel", "hostel"), true);
    assert.equal(matchesGroup("Hotel", "hostel"), false);
    assert.equal(matchesGroup(null, "hostel"), false);
  });
});
