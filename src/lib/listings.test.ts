import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { canRenew, isExpired, listingCategoryLabel } from "./listings";

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 10);
const inDays = (d: number) => new Date(now + d * DAY_MS).toISOString();

describe("listings", () => {
  it("labels categories, with a fallback", () => {
    assert.equal(listingCategoryLabel("lessons"), "Lessons & tutoring");
    assert.equal(listingCategoryLabel("unknown"), "Other");
  });

  it("expires at expires_at", () => {
    assert.equal(isExpired(inDays(1), now), false);
    assert.equal(isExpired(inDays(-1), now), true);
  });

  it("renews only near the end or after expiry, and never hidden or removed", () => {
    assert.equal(canRenew({ status: "published", expires_at: inDays(20) }, now), false);
    assert.equal(canRenew({ status: "published", expires_at: inDays(5) }, now), true);
    assert.equal(canRenew({ status: "published", expires_at: inDays(-3) }, now), true);
    assert.equal(canRenew({ status: "held", expires_at: inDays(2) }, now), true);
    assert.equal(canRenew({ status: "hidden", expires_at: inDays(2) }, now), false);
    assert.equal(canRenew({ status: "removed", expires_at: inDays(-2) }, now), false);
  });
});
