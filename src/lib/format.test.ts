import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { searchMeta } from "./format";

describe("searchMeta", () => {
  it("puts the place first, then the category", () => {
    assert.equal(
      searchMeta({ locality: "Margaret River", region: "WA", category: "Restaurant" }),
      "Margaret River WA · Restaurant",
    );
  });

  it("falls back to the state when there is no locality", () => {
    assert.equal(
      searchMeta({ locality: null, region: "QLD", category: "Farm" }),
      "QLD · Farm",
    );
  });

  it("works without a category", () => {
    assert.equal(
      searchMeta({ locality: "Richmond", region: "VIC", category: null }),
      "Richmond VIC",
    );
  });

  it("is empty when nothing is known", () => {
    assert.equal(searchMeta({ locality: null, region: null, category: null }), "");
  });
});
