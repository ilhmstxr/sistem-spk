import { calculateAhp } from "./ahp.engine";
import { calculateSaw } from "./saw.engine";
import { calculateTopsis } from "./topsis.engine";
import type {
  AhpInput,
  DssCriterionInput,
  DssEvaluationResult,
  DssVendorInput,
  MethodComparisonItem,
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
}

/**
 * Orchestrates full isomorphic AHP + TOPSIS + SAW evaluation and rank comparison.
 */
export function evaluateDss({
  criteria,
  pairwise,
  vendors,
}: EvaluateDssParams): DssEvaluationResult {
  const sortedCriteria = [...criteria].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.code.localeCompare(b.code)
  );
  const ahp = calculateAhp(sortedCriteria, pairwise);
  const topsis = calculateTopsis(sortedCriteria, ahp.weights, vendors);
  const saw = calculateSaw(sortedCriteria, ahp.weights, vendors);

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
    ahp,
    topsis,
    saw,
    comparison,
  };
}
