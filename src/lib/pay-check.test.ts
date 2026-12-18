import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AWARD_IDS, AWARD_RATES, MINIMUM_WAGE } from "./constants";
import {
  checkPay,
  minimumFor,
  nextLevelFor,
  parseAmount,
  type PayCheckInput,
} from "./pay-check";

const hourly = (rate: number | null, over: Partial<PayCheckInput> = {}): PayCheckInput => ({
  mode: "hourly",
  basis: "casual",
  award: "horticulture",
  hourly: rate,
  perPiece: null,
  piecesPerHour: null,
  ...over,
});

const horti = AWARD_RATES.awards.horticulture;

describe("AWARD_RATES", () => {
  it("cada award tiene tarifas positivas y casual > base", () => {
    for (const id of AWARD_IDS) {
      const r = AWARD_RATES.awards[id];
      assert.ok(r.base > 0, `${id}.base`);
      assert.ok(r.casual > r.base, `${id}.casual`);
      // Casual = base + 25% de loading, redondeado al centavo.
      assert.ok(Math.abs(r.casual - r.base * 1.25) <= 0.01, `${id} loading`);
    }
  });

  it("'Not sure' usa el National Minimum Wage", () => {
    assert.equal(minimumFor("national", "full_time"), MINIMUM_WAGE.base);
    assert.equal(minimumFor("national", "casual"), MINIMUM_WAGE.casual);
  });
});

describe("parseAmount", () => {
  it("acepta $, espacios y coma decimal", () => {
    assert.equal(parseAmount("30"), 30);
    assert.equal(parseAmount(" $30.50 "), 30.5);
    assert.equal(parseAmount("30,5"), 30.5);
    assert.equal(parseAmount(".5"), 0.5);
  });

  it("vacío o inválido → null", () => {
    assert.equal(parseAmount(""), null);
    assert.equal(parseAmount("  "), null);
    assert.equal(parseAmount("abc"), null);
    assert.equal(parseAmount("-5"), null);
    assert.equal(parseAmount("1.2.3"), null);
  });
});

describe("checkPay", () => {
  it("vacío → sin resultado", () => {
    assert.equal(checkPay(hourly(null)), null);
    assert.equal(
      checkPay({ ...hourly(null), mode: "piece", perPiece: 40, piecesPerHour: null }),
      null,
    );
  });

  it("0 → sin resultado", () => {
    assert.equal(checkPay(hourly(0)), null);
    assert.equal(
      checkPay({ ...hourly(null), mode: "piece", perPiece: 0, piecesPerHour: 2 }),
      null,
    );
  });

  it("exactamente el mínimo no queda por debajo", () => {
    const r = checkPay(hourly(horti.casual));
    assert.deepEqual(r, { rate: horti.casual, minimum: horti.casual, below: false, gap: 0 });
  });

  it("un centavo menos sí queda por debajo", () => {
    const r = checkPay(hourly(horti.casual - 0.01));
    assert.equal(r?.below, true);
    assert.equal(r?.gap, 0.01);
  });

  it("decimales: gap al centavo, sin errores de punto flotante", () => {
    const r = checkPay(hourly(30.1));
    assert.equal(r?.below, true);
    assert.equal(r?.gap, Math.round((horti.casual - 30.1) * 100) / 100);
  });

  it("casual loading: la misma paga es legal full-time y baja para casual", () => {
    const rate = horti.base + 1;
    assert.equal(checkPay(hourly(rate, { basis: "full_time" }))?.below, false);
    assert.equal(checkPay(hourly(rate, { basis: "part_time" }))?.below, false);
    assert.equal(checkPay(hourly(rate, { basis: "casual" }))?.below, true);
  });

  it("piece rate: pago por pieza × piezas por hora", () => {
    const r = checkPay({
      ...hourly(null),
      mode: "piece",
      perPiece: 1.15,
      piecesPerHour: 20,
    });
    assert.equal(r?.rate, 23);
    assert.equal(r?.below, true);
    assert.equal(r?.gap, Math.round((horti.casual - 23) * 100) / 100);

    const ok = checkPay({ ...hourly(null), mode: "piece", perPiece: 45, piecesPerHour: 1 });
    assert.equal(ok?.below, false);
  });

  it("piece rate ignora el campo por hora y viceversa", () => {
    const r = checkPay({ ...hourly(100), mode: "piece", perPiece: 1, piecesPerHour: 10 });
    assert.equal(r?.rate, 10);
    const h = checkPay({ ...hourly(40), perPiece: 1, piecesPerHour: 1 });
    assert.equal(h?.rate, 40);
  });

  it("'Not sure' compara con el mínimo nacional", () => {
    const r = checkPay(hourly(MINIMUM_WAGE.base, { award: "national", basis: "full_time" }));
    assert.equal(r?.minimum, MINIMUM_WAGE.base);
    assert.equal(r?.below, false);
  });
});

describe("nextLevelFor", () => {
  it("los awards tienen un nivel 2 mayor al de entrada", () => {
    for (const id of AWARD_IDS.filter((id) => id !== "national")) {
      for (const basis of ["casual", "full_time"] as const) {
        const next = nextLevelFor(id, basis);
        assert.ok(next !== null && next > minimumFor(id, basis), `${id} ${basis}`);
      }
    }
  });

  it("'Not sure' no tiene niveles", () => {
    assert.equal(nextLevelFor("national", "casual"), null);
  });
});
