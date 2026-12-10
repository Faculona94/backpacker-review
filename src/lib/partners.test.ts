import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CONTEXTUAL_PARTNERS_MAX,
  contextualPartners,
  PARTNER_SECTIONS,
  PARTNERS,
  visiblePartners,
} from "./partners";

const ids = (list: readonly { id: string }[]) => list.map((p) => p.id);

describe("PARTNERS", () => {
  it("has unique ids", () => {
    assert.equal(new Set(ids(PARTNERS)).size, PARTNERS.length);
  });

  it("puts every partner in a known section", () => {
    const sections = PARTNER_SECTIONS.map((s) => s.id as string);
    for (const p of PARTNERS) assert.ok(sections.includes(p.section), p.id);
  });

  it("uses https links", () => {
    for (const p of PARTNERS) {
      if (p.url !== null) assert.match(p.url, /^https:\/\//, p.id);
    }
  });
});

describe("visiblePartners", () => {
  it("returns only partners of the section that have a URL", () => {
    for (const s of PARTNER_SECTIONS) {
      for (const p of visiblePartners(s.id)) {
        assert.equal(p.section, s.id);
        assert.notEqual(p.url, null);
      }
    }
  });

  it("hides placeholders (url: null)", () => {
    const placeholders = (PARTNERS as readonly { id: string; url: string | null }[])
      .filter((p) => p.url === null)
      .map((p) => p.id);
    const shown = PARTNER_SECTIONS.flatMap((s) => ids(visiblePartners(s.id)));
    for (const id of placeholders) assert.ok(!shown.includes(id), id);
  });
});

describe("contextualPartners", () => {
  const none = { roles: [], counts88: [] };

  it("suggests RSA for bars and pubs", () => {
    assert.deepEqual(ids(contextualPartners({ category: "Cocktail Bar", ...none })), ["rsa_course"]);
    assert.deepEqual(ids(contextualPartners({ category: "Pub", ...none })), ["rsa_course"]);
  });

  it("suggests RSA when bartenders reviewed it", () => {
    assert.deepEqual(
      ids(contextualPartners({ category: "Restaurant", roles: ["bartender"], counts88: [] })),
      ["rsa_course"],
    );
  });

  it("suggests the White Card for construction", () => {
    assert.deepEqual(ids(contextualPartners({ category: "Construction", ...none })), ["white_card"]);
  });

  it("suggests the 88 days guide for farms or when reviews say it counts", () => {
    assert.deepEqual(ids(contextualPartners({ category: "Farm", ...none })), ["specified_work_88_days"]);
    assert.deepEqual(
      ids(contextualPartners({ category: "Café", roles: [], counts88: ["no", "yes"] })),
      ["specified_work_88_days"],
    );
  });

  it("returns nothing when no rule matches", () => {
    assert.deepEqual(contextualPartners({ category: "Café", ...none }), []);
    assert.deepEqual(contextualPartners({ category: null, ...none }), []);
  });

  it("caps the block", () => {
    const list = contextualPartners({
      category: "Winery",
      roles: ["construction"],
      counts88: ["yes"],
    });
    assert.equal(list.length, CONTEXTUAL_PARTNERS_MAX);
  });

  it("does not match words that only contain 'bar'", () => {
    assert.deepEqual(contextualPartners({ category: "Barbershop", ...none }), []);
  });
});
