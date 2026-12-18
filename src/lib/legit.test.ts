import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LEGIT_FLAGS, MINIMUM_WAGE } from "./constants";
import {
  legitLevel,
  reportBadge,
  reportedFlags,
  type LegitReviewInput,
} from "./legit";

const clean: LegitReviewInput = {
  pay_type: "hourly",
  hourly_rate: 35,
  employment_basis: "casual",
  got_payslip: true,
  cash_no_receipt: false,
  unpaid_trial: false,
  counts_88_days: "yes",
  tags: [],
};

describe("LEGIT_FLAGS", () => {
  it("slugs únicos y cada flag con explicación, link y pregunta", () => {
    const slugs = LEGIT_FLAGS.map((f) => f.value);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const f of LEGIT_FLAGS) {
      assert.ok(f.why.length > 0 && f.question.length > 0, f.value);
      assert.match(f.url, /^https:\/\//, f.value);
    }
  });
});

describe("legitLevel", () => {
  it("sin flags → Looks OK", () => {
    assert.equal(legitLevel([]), "ok");
  });

  it("1 o 2 flags medios → Ask before you go", () => {
    assert.equal(legitLevel(["unpaid_trial"]), "ask");
    assert.equal(legitLevel(["unpaid_trial", "rent_deducted"]), "ask");
  });

  it("3 flags medios → High risk", () => {
    assert.equal(
      legitLevel(["unpaid_trial", "rent_deducted", "no_88_days_proof"]),
      "high_risk",
    );
  });

  it("un solo flag grave → High risk", () => {
    for (const f of LEGIT_FLAGS.filter((f) => f.severity === "high")) {
      assert.equal(legitLevel([f.value]), "high_risk", f.value);
    }
  });

  it("flags repetidos cuentan una vez", () => {
    assert.equal(
      legitLevel(["unpaid_trial", "unpaid_trial", "unpaid_trial"]),
      "ask",
    );
  });
});

describe("reportedFlags", () => {
  it("sin reseñas o con reseñas limpias → nada", () => {
    assert.deepEqual(reportedFlags([]), {});
    assert.deepEqual(reportedFlags([clean, clean]), {});
  });

  it("cuenta cada hecho reportado", () => {
    const counts = reportedFlags([
      { ...clean, cash_no_receipt: true },
      { ...clean, got_payslip: false },
      { ...clean, unpaid_trial: true, counts_88_days: "no" },
      { ...clean, tags: ["late_pay", "rent_deducted_from_pay"] },
      { ...clean, hourly_rate: MINIMUM_WAGE.casual - 1 },
    ]);
    assert.deepEqual(counts, {
      cash_no_payslip: 2,
      below_minimum: 1,
      unpaid_trial: 1,
      rent_deducted: 1,
      no_88_days_proof: 1,
    });
  });

  it("cash y sin payslip en la misma reseña cuenta una vez", () => {
    const counts = reportedFlags([
      { ...clean, cash_no_receipt: true, got_payslip: false },
    ]);
    assert.equal(counts.cash_no_payslip, 1);
  });

  it("88 días 'no aplica' no es un reporte", () => {
    assert.deepEqual(reportedFlags([{ ...clean, counts_88_days: "na" }]), {});
  });
});

describe("reportBadge", () => {
  it("singular, plural y descripción", () => {
    assert.equal(reportBadge("unpaid_trial", 1), "1 report: unpaid trial");
    assert.equal(
      reportBadge("cash_no_payslip", 2),
      "2 reports: cash only or no payslip",
    );
  });
});
