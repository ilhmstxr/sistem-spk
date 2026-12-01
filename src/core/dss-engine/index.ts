import Decimal from "decimal.js";
import { calculateAhp } from "./ahp.engine";
import { calculateSaw } from "./saw.engine";
import { calculateTopsis } from "./topsis.engine";
import type {
  AhpInput,
  DssCriterionInput,
  DssEvaluationResult,
  DssVendorInput,
  MethodComparisonItem,
  WeightMode,
} from "./types";

export * from "./constants";
export * from "./types";
export * from "./ahp.engine";
export * from "./topsis.engine";
export * from "./saw.engine";
export * from "./sensitivity.engine";

export interface EvaluateDssParams {
  criteria: DssCriterionInput[];
  pairwise: AhpInput;
  vendors: DssVendorInput[];
  weightMode?: WeightMode;
  customWeights?: Record<string, number>;
}

/**
 * Normalizes user-specified custom weights per criterion using 20-digit Decimal precision
 * so total sum equals exactly 1.0 (falls back to equal weights if sum <= 0).
 */
export function normalizeCustomWeights(
  criteria: DssCriterionInput[],
  customWeights?: Record<string, number>
): { weights: number[]; weightsByCode: Record<string, number> } {
  const n = criteria.length;
  if (n === 0) return { weights: [], weightsByCode: {} };

  const rawDec = criteria.map((c) => {
    const val = customWeights?.[c.code];
    return typeof val === "number" && Number.isFinite(val) && val > 0
      ? new Decimal(val)
      : new Decimal(0);
  });

  const total = rawDec.reduce((acc, d) => acc.plus(d), new Decimal(0));
  const normalizedDec = total.gt(0)
    ? rawDec.map((d) => d.div(total))
    : criteria.map(() => new Decimal(1).div(n));

  const weights = normalizedDec.map((d) => d.toNumber());
  const weightsByCode: Record<string, number> = {};
  criteria.forEach((c, idx) => {
    weightsByCode[c.code] = weights[idx];
  });

  return { weights, weightsByCode };
}

/**
 * Orchestrates full isomorphic AHP (or Custom Category Weights) + TOPSIS + SAW evaluation.
 */
export function evaluateDss({
  criteria,
  pairwise,
  vendors,
  weightMode = "AHP",
  customWeights,
}: EvaluateDssParams): DssEvaluationResult {
  const sortedCriteria = [...criteria].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.code.localeCompare(b.code)
  );
  const ahp = calculateAhp(sortedCriteria, pairwise);

  let activeWeights = ahp.weights;
  let activeWeightsByCode = ahp.weightsByCode;

  if (weightMode === "CUSTOM") {
    const norm = normalizeCustomWeights(sortedCriteria, customWeights);
    activeWeights = norm.weights;
    activeWeightsByCode = norm.weightsByCode;
  }

  const topsis = calculateTopsis(sortedCriteria, activeWeights, vendors);
  const saw = calculateSaw(sortedCriteria, activeWeights, vendors);

  const comparison: MethodComparisonItem[] = topsis.rankings.map((tItem) => {
    const sItem = saw.byVendorCode[tItem.code];
    const sawRank = sItem?.rank ?? tItem.rank;
    return {
      code: tItem.code,
      name: tItem.name,
      dataType: tItem.dataType,
      topsisScore: tItem.score,
      topsisRank: tItem.rank,
      sawScore: sItem?.score ?? 0,
      sawRank,
      rankDelta: Math.abs(tItem.rank - sawRank),
    };
  });

  return {
    weightMode,
    activeWeights,
    activeWeightsByCode,
    ahp,
    topsis,
    saw,
    comparison,
  };
}
