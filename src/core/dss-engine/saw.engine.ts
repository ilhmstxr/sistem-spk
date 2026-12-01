import Decimal from "decimal.js";
import type { DssCriterionInput, DssVendorInput, SawRankingItem, SawResult } from "./types";

/**
 * Calculates Simple Additive Weighting (SAW) comparison scores & ranks.
 */
export function calculateSaw(
  criteria: DssCriterionInput[],
  weights: number[],
  vendors: DssVendorInput[]
): SawResult {
  const criteriaCodes = criteria.map((c) => c.code);
  const vendorCodes = vendors.map((v) => v.code);
  const n = criteria.length;
  const m = vendors.length;

  if (n === 0 || m === 0) {
    return {
      criteriaCodes,
      vendorCodes,
      maxValues: criteria.map(() => 0),
      minValues: criteria.map(() => 0),
      rMatrix: [],
      weightedMatrix: [],
      rankings: [],
      byVendorCode: {},
    };
  }

  const wDec = weights.map((w) => new Decimal(w ?? 0));
  const xDec: Decimal[][] = vendors.map((v) =>
    criteria.map((c) => new Decimal(v.scores[c.code] ?? 0))
  );

  const maxDec: Decimal[] = [];
  const minDec: Decimal[] = [];

  for (let j = 0; j < n; j++) {
    let colMax = xDec[0][j];
    let colMin = xDec[0][j];
    for (let i = 1; i < m; i++) {
      if (xDec[i][j].gt(colMax)) colMax = xDec[i][j];
      if (xDec[i][j].lt(colMin)) colMin = xDec[i][j];
    }
    maxDec.push(colMax);
    minDec.push(colMin);
  }

  const rDec: Decimal[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (criteria[j].attributeType === "COST") {
        return xDec[i][j].isZero() ? new Decimal(0) : minDec[j].div(xDec[i][j]);
      }
      return maxDec[j].isZero() ? new Decimal(0) : xDec[i][j].div(maxDec[j]);
    })
  );

  const weightedDec: Decimal[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => wDec[j].times(rDec[i][j]))
  );

  const unranked = vendors.map((vendor, i) => {
    const scoreDec = weightedDec[i].reduce((acc, val) => acc.plus(val), new Decimal(0));
    return {
      vendorId: vendor.id,
      code: vendor.code,
      name: vendor.name,
      dataType: vendor.dataType,
      scoreDec,
      score: scoreDec.toNumber(),
      scoreRaw: scoreDec.toString(),
    };
  });

  const sorted = [...unranked].sort((a, b) => {
    const cmp = b.scoreDec.comparedTo(a.scoreDec);
    if (cmp !== 0) return cmp;
    return a.code.localeCompare(b.code);
  });

  const rankings: SawRankingItem[] = sorted.map((item, idx) => ({
    vendorId: item.vendorId,
    code: item.code,
    name: item.name,
    dataType: item.dataType,
    score: item.score,
    scoreRaw: item.scoreRaw,
    rank: idx + 1,
  }));

  const byVendorCode: Record<string, SawRankingItem> = {};
  for (const r of rankings) {
    byVendorCode[r.code] = r;
  }

  return {
    criteriaCodes,
    vendorCodes,
    maxValues: maxDec.map((v) => v.toNumber()),
    minValues: minDec.map((v) => v.toNumber()),
    rMatrix: rDec.map((row) => row.map((v) => v.toNumber())),
    weightedMatrix: weightedDec.map((row) => row.map((v) => v.toNumber())),
    rankings,
    byVendorCode,
  };
}
