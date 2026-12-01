import Decimal from "decimal.js";
import { calculateSaw } from "./saw.engine";
import { calculateTopsis } from "./topsis.engine";
import type { DssCriterionInput, DssVendorInput, SensitivityResult } from "./types";

/**
 * Proportionally redistributes all non-target criterion weights so total sum remains exactly 1.0.
 * Formula: Wj' = Wj * (1 - Wk') / (1 - Wk) for all j != k.
 */
export function redistributeWeights(
  baselineWeights: number[],
  targetIndex: number,
  newTargetWeight: number
): number[] {
  const n = baselineWeights.length;
  if (n === 0) return [];
  if (targetIndex < 0 || targetIndex >= n) return [...baselineWeights];

  const clampedTarget = Math.min(1, Math.max(0, newTargetWeight));
  const wk = new Decimal(baselineWeights[targetIndex] ?? 0);
  const wkPrime = new Decimal(clampedTarget);
  const remainingOld = new Decimal(1).minus(wk);
  const remainingNew = new Decimal(1).minus(wkPrime);

  const result: Decimal[] = new Array(n);
  result[targetIndex] = wkPrime;

  if (n === 1) {
    return [1];
  }

  if (remainingOld.lte(0)) {
    const equalShare = remainingNew.div(n - 1);
    for (let j = 0; j < n; j++) {
      if (j !== targetIndex) result[j] = equalShare;
    }
  } else {
    const ratio = remainingNew.div(remainingOld);
    for (let j = 0; j < n; j++) {
      if (j !== targetIndex) {
        result[j] = new Decimal(baselineWeights[j] ?? 0).times(ratio);
      }
    }
  }

  return result.map((d) => d.toNumber());
}

/**
 * Runs a temporary What-If sensitivity simulation for a target criterion weight change.
 */
export function simulateSensitivity(
  criteria: DssCriterionInput[],
  baselineWeights: number[],
  vendors: DssVendorInput[],
  targetIndex: number,
  newTargetWeight: number
): SensitivityResult {
  const newWeights = redistributeWeights(baselineWeights, targetIndex, newTargetWeight);
  const weightsByCode: Record<string, number> = {};
  criteria.forEach((c, idx) => {
    weightsByCode[c.code] = newWeights[idx] ?? 0;
  });

  const baseTopsis = calculateTopsis(criteria, baselineWeights, vendors);
  const simTopsis = calculateTopsis(criteria, newWeights, vendors);
  const baseSaw = calculateSaw(criteria, baselineWeights, vendors);
  const simSaw = calculateSaw(criteria, newWeights, vendors);

  const comparison = simTopsis.rankings.map((simItem) => {
    const bTop = baseTopsis.byVendorCode[simItem.code];
    const bSaw = baseSaw.byVendorCode[simItem.code];
    const sSaw = simSaw.byVendorCode[simItem.code];
    return {
      code: simItem.code,
      name: simItem.name,
      dataType: simItem.dataType,
      baselineTopsisScore: bTop?.score ?? 0,
      baselineTopsisRank: bTop?.rank ?? 0,
      simulatedTopsisScore: simItem.score,
      simulatedTopsisRank: simItem.rank,
      topsisRankDelta: (bTop?.rank ?? simItem.rank) - simItem.rank,
      baselineSawScore: bSaw?.score ?? 0,
      baselineSawRank: bSaw?.rank ?? 0,
      simulatedSawScore: sSaw?.score ?? 0,
      simulatedSawRank: sSaw?.rank ?? 0,
      sawRankDelta: (bSaw?.rank ?? 0) - (sSaw?.rank ?? 0),
    };
  });

  return {
    weights: newWeights,
    weightsByCode,
    topsis: simTopsis,
    saw: simSaw,
    comparison,
  };
}
