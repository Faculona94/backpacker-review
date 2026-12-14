import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MINIMUM_WAGE } from "./constants";
import { checkPay } from "./pay-check";

describe("checkPay", () => {
  it("returns empty for blank, zero or invalid input", () => {
    for (const input of ["", "  ", "0", "-5", "abc"]) {
      assert.deepEqual(checkPay(input, "casual"), { status: "empty" });
    }
  });

  it("treats exactly the minimum as ok", () => {
    assert.deepEqual(checkPay(String(MINIMUM_WAGE.casual), "casual"), {
      status: "ok",
      minimum: MINIMUM_WAGE.casual,
    });
    assert.equal(checkPay(String(MINIMUM_WAGE.base), "permanent").status, "ok");
  });

  it("reports the gap below the minimum, rounded to cents", () => {
    assert.deepEqual(checkPay("24.50", "casual"), {
      status: "below",
      minimum: MINIMUM_WAGE.casual,
      gap: Math.round((MINIMUM_WAGE.casual - 24.5) * 100) / 100,
    });
  });

  it("uses the base minimum for full/part-time", () => {
    assert.equal(checkPay("30", "permanent").status, "ok");
    assert.equal(checkPay("30", "casual").status, "below");
  });

  it("accepts a leading dollar sign", () => {
    assert.equal(checkPay("$40", "casual").status, "ok");
  });
});
