import { describe, expect, it } from "vitest";
import {
  calculateAhp,
  calculateSaw,
  calculateTopsis,
  evaluateDss,
  redistributeWeights,
  simulateSensitivity,
} from "../src/core/dss-engine";
import {
  NEOSTARINDO_CRITERIA,
  NEOSTARINDO_PAIRWISE_UPPER,
  NEOSTARINDO_VENDORS,
} from "../src/core/dss-engine/neostarindo-dataset";

const criteriaInputs = NEOSTARINDO_CRITERIA.map((c) => ({
  code: c.code,
  name: c.name,
  attributeType: c.attributeType,
  sortOrder: c.sortOrder,
}));

const vendorInputs = NEOSTARINDO_VENDORS.map((v) => ({
  code: v.code,
  name: v.name,
  dataType: v.dataType,
  picInfo: v.picInfo,
  scores: v.scores,
}));

describe("NeoVendor Isomorphic DSS Engine", () => {
  it("computes exact AHP weights and consistency ratio for PT. Neostarindo C1..C7", () => {
    const ahp = calculateAhp(criteriaInputs, NEOSTARINDO_PAIRWISE_UPPER);

    expect(ahp.isConsistent).toBe(true);
    expect(ahp.criteriaCount).toBe(7);
    expect(ahp.ri).toBe(1.32);

    // Exact expected weights in C1..C7 order
    expect(ahp.weightsByCode.C1).toBeCloseTo(0.213979, 5); // Konsistensi Kualitas
    expect(ahp.weightsByCode.C2).toBeCloseTo(0.306665, 5); // Harga
    expect(ahp.weightsByCode.C3).toBeCloseTo(0.14554, 5); // Kapasitas Produksi
    expect(ahp.weightsByCode.C4).toBeCloseTo(0.04873, 5); // Variasi Produk
    expect(ahp.weightsByCode.C5).toBeCloseTo(0.04873, 5); // Ketepatan Pengiriman
    expect(ahp.weightsByCode.C6).toBeCloseTo(0.14554, 5); // Ketersediaan Stok
    expect(ahp.weightsByCode.C7).toBeCloseTo(0.090815, 5); // Fleksibilitas Pembayaran

    expect(ahp.lambdaMax).toBeCloseTo(7.068563, 5);
    expect(ahp.ci).toBeCloseTo(0.011427, 5);
    expect(ahp.cr).toBeCloseTo(0.008657, 5);
    expect(ahp.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("computes exact TOPSIS rankings for all 30 vendors", () => {
    const result = evaluateDss({
      criteria: criteriaInputs,
      pairwise: NEOSTARINDO_PAIRWISE_UPPER,
      vendors: vendorInputs,
    });

    const r = result.topsis.rankings;
    expect(r).toHaveLength(30);

    expect(r[0].code).toBe("A28");
    expect(r[0].score).toBeCloseTo(0.813766, 5);

    expect(r[1].code).toBe("A23");
    expect(r[1].score).toBeCloseTo(0.805669, 5);

    expect(r[2].code).toBe("A19");
    expect(r[2].score).toBeCloseTo(0.738257, 5);

    expect(r[3].code).toBe("A24");
    expect(r[3].score).toBeCloseTo(0.724219, 5);

    expect(r[4].code).toBe("A10");
    expect(r[4].score).toBeCloseTo(0.710682, 5);

    expect(r[28].code).toBe("A11");
    expect(r[28].score).toBeCloseTo(0.420919, 5);

    expect(r[29].code).toBe("A13");
    expect(r[29].score).toBeCloseTo(0.381023, 5);
  });

  it("recalculates TOPSIS & SAW dynamically when filtered to ACTUAL vs SIMULATION", () => {
    const actualVendors = vendorInputs.filter((v) => v.dataType === "ACTUAL");
    const simVendors = vendorInputs.filter((v) => v.dataType === "SIMULATION");

    const actualRes = evaluateDss({
      criteria: criteriaInputs,
      pairwise: NEOSTARINDO_PAIRWISE_UPPER,
      vendors: actualVendors,
    });
    const simRes = evaluateDss({
      criteria: criteriaInputs,
      pairwise: NEOSTARINDO_PAIRWISE_UPPER,
      vendors: simVendors,
    });

    expect(actualRes.topsis.rankings).toHaveLength(21);
    expect(actualRes.topsis.rankings[0].code).toBe("A19");
    expect(simRes.topsis.rankings).toHaveLength(9);
    // Divisors must differ because Euclidean norm is computed on the subset
    expect(actualRes.topsis.divisors[0]).not.toBeCloseTo(simRes.topsis.divisors[0], 3);
  });

  it("supports SAW comparison and proportional sensitivity with absolute delta", () => {
    const base = evaluateDss({
      criteria: criteriaInputs,
      pairwise: NEOSTARINDO_PAIRWISE_UPPER,
      vendors: vendorInputs,
    });

    expect(base.saw.rankings).toHaveLength(30);
    expect(base.comparison[0].code).toBe("A28");

    // Scenario 1: Harga (index 1, C2) +0.10 absolute
    const newTarget = base.ahp.weights[1] + 0.1;
    const redistributed = redistributeWeights(base.ahp.weights, 1, newTarget);
    expect(redistributed[1]).toBeCloseTo(newTarget, 8);
    expect(redistributed.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);

    const sim = simulateSensitivity(
      criteriaInputs,
      base.ahp.weights,
      vendorInputs,
      1,
      newTarget
    );
    expect(sim.comparison).toHaveLength(30);
  });

  it("handles 2D matrix input, inconsistent CR > 0.10 warning, n <= 2, and identical vendor scores", () => {
    // 2D matrix equivalence
    const ahpPairs = calculateAhp(criteriaInputs, NEOSTARINDO_PAIRWISE_UPPER);
    const ahp2D = calculateAhp(criteriaInputs, ahpPairs.matrixA);
    expect(ahp2D.cr).toBeCloseTo(ahpPairs.cr, 10);

    // n <= 2 always consistent
    const twoCrit = criteriaInputs.slice(0, 2);
    const ahp2 = calculateAhp(twoCrit, [{ rowCode: "C1", colCode: "C2", value: 5 }]);
    expect(ahp2.isConsistent).toBe(true);
    expect(ahp2.cr).toBe(0);

    // Inconsistent 3x3 matrix (C1>C2 by 9, C2>C3 by 9, C3>C1 by 9)
    const threeCrit = criteriaInputs.slice(0, 3);
    const inconsistentAhp = calculateAhp(threeCrit, [
      { rowCode: "C1", colCode: "C2", value: 9 },
      { rowCode: "C2", colCode: "C3", value: 9 },
      { rowCode: "C1", colCode: "C3", value: 1 / 9 },
    ]);
    expect(inconsistentAhp.cr).toBeGreaterThan(0.1);
    expect(inconsistentAhp.isConsistent).toBe(false);
    expect(inconsistentAhp.warning).toBeTruthy();

    // Identical vendor scores (D+ + D- = 0 -> score = 0)
    const identicalTopsis = calculateTopsis(twoCrit, [0.5, 0.5], [
      { code: "V2", name: "Vendor Two", dataType: "ACTUAL", scores: { C1: 3, C2: 3 } },
      { code: "V1", name: "Vendor One", dataType: "ACTUAL", scores: { C1: 3, C2: 3 } },
    ]);
    expect(identicalTopsis.rankings[0].score).toBe(0);
    expect(identicalTopsis.rankings[0].code).toBe("V1"); // Code ascending tie-break
    const identicalSaw = calculateSaw(twoCrit, [0.5, 0.5], [
      { code: "V2", name: "Vendor Two", dataType: "ACTUAL", scores: { C1: 3, C2: 3 } },
      { code: "V1", name: "Vendor One", dataType: "ACTUAL", scores: { C1: 3, C2: 3 } },
    ]);
    expect(identicalSaw.rankings[0].code).toBe("V1");
  });

  it("supports CUSTOM weight mode per category with automatic normalization to 1.0", () => {
    const customResult = evaluateDss({
      criteria: criteriaInputs,
      pairwise: [],
      vendors: vendorInputs,
      weightMode: "CUSTOM",
      customWeights: {
        C1: 40, // Konsistensi Kualitas 40%
        C2: 10,
        C3: 10,
        C4: 10,
        C5: 10,
        C6: 10,
        C7: 10,
      },
    });

    expect(customResult.weightMode).toBe("CUSTOM");
    expect(customResult.activeWeightsByCode.C1).toBeCloseTo(0.4, 10);
    expect(customResult.activeWeightsByCode.C2).toBeCloseTo(0.1, 10);
    expect(customResult.activeWeights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(customResult.topsis.rankings).toHaveLength(30);
    expect(customResult.saw.rankings).toHaveLength(30);
  });
});
