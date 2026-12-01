import Decimal from "decimal.js";
import type { DssCriterionInput, DssVendorInput, TopsisRankingItem, TopsisResult } from "./types";

/**
 * Calculates TOPSIS normalized matrix, weighted matrix, ideal solutions,
 * ideal distances, preference scores, and rankings using 20-digit Decimal precision.
 */
export function calculateTopsis(
  criteria: DssCriterionInput[],
  weights: number[],
  vendors: DssVendorInput[]
): TopsisResult {
  const criteriaCodes = criteria.map((c) => c.code);
  const vendorCodes = vendors.map((v) => v.code);
  const n = criteria.length;
  const m = vendors.length;

  if (n === 0 || m === 0) {
    return {
      criteriaCodes,
      vendorCodes,
      rawMatrix: [],
      divisors: criteria.map(() => 0),
      rMatrix: [],
      yMatrix: [],
      idealPositive: criteria.map(() => 0),
      idealNegative: criteria.map(() => 0),
      rankings: [],
      byVendorCode: {},
    };
  }

  const wDec = weights.map((w) => new Decimal(w ?? 0));

  // Build X_ij matrix
  const xDec: Decimal[][] = vendors.map((v) =>
    criteria.map((c) => new Decimal(v.scores[c.code] ?? 0))
  );

  // 1. Euclidean normalization divisors Div_j = sqrt(sum_i(X_ij^2))
  const divDec: Decimal[] = Array.from({ length: n }, (_, j) => {
    let sumSq = new Decimal(0);
    for (let i = 0; i < m; i++) {
      sumSq = sumSq.plus(xDec[i][j].pow(2));
    }
    return sumSq.sqrt();
  });

  // 2. Normalized matrix Rij = X_ij / Div_j
  const rDec: Decimal[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      divDec[j].isZero() ? new Decimal(0) : xDec[i][j].div(divDec[j])
    )
  );

  // 3. Weighted normalized matrix Y_ij = W_j * R_ij
  const yDec: Decimal[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => wDec[j].times(rDec[i][j]))
  );

  // 4. Positive (A+) & Negative (A-) Ideal Solutions
  const aPlusDec: Decimal[] = [];
  const aNegDec: Decimal[] = [];

  for (let j = 0; j < n; j++) {
    let colMax = yDec[0][j];
    let colMin = yDec[0][j];
    for (let i = 1; i < m; i++) {
      if (yDec[i][j].gt(colMax)) colMax = yDec[i][j];
      if (yDec[i][j].lt(colMin)) colMin = yDec[i][j];
    }
    if (criteria[j].attributeType === "COST") {
      aPlusDec.push(colMin);
      aNegDec.push(colMax);
    } else {
      aPlusDec.push(colMax);
      aNegDec.push(colMin);
    }
  }

  // 5. Distances D+, D- and Preference Value Vi = D- / (D+ + D-)
  const unranked = vendors.map((vendor, i) => {
    let sumPlusSq = new Decimal(0);
    let sumNegSq = new Decimal(0);
    for (let j = 0; j < n; j++) {
      sumPlusSq = sumPlusSq.plus(yDec[i][j].minus(aPlusDec[j]).pow(2));
      sumNegSq = sumNegSq.plus(yDec[i][j].minus(aNegDec[j]).pow(2));
    }
    const dPlus = sumPlusSq.sqrt();
    const dMinus = sumNegSq.sqrt();
    const denom = dPlus.plus(dMinus);
    const scoreDec = denom.isZero() ? new Decimal(0) : dMinus.div(denom);

    return {
      vendorId: vendor.id,
      code: vendor.code,
      name: vendor.name,
      dataType: vendor.dataType,
      picInfo: vendor.picInfo,
      dPlus: dPlus.toNumber(),
      dMinus: dMinus.toNumber(),
      scoreDec,
      score: scoreDec.toNumber(),
      scoreRaw: scoreDec.toString(),
    };
  });

  // Sort strictly by full 20-digit Decimal score descending, then code ascending
  const sorted = [...unranked].sort((a, b) => {
    const cmp = b.scoreDec.comparedTo(a.scoreDec);
    if (cmp !== 0) return cmp;
    return a.code.localeCompare(b.code);
  });

  const rankings: TopsisRankingItem[] = sorted.map((item, idx) => ({
    vendorId: item.vendorId,
    code: item.code,
    name: item.name,
    dataType: item.dataType,
    picInfo: item.picInfo,
    dPlus: item.dPlus,
    dMinus: item.dMinus,
    score: item.score,
    scoreRaw: item.scoreRaw,
    rank: idx + 1,
  }));

  const byVendorCode: Record<string, TopsisRankingItem> = {};
  for (const r of rankings) {
    byVendorCode[r.code] = r;
  }

  return {
    criteriaCodes,
    vendorCodes,
    rawMatrix: xDec.map((row) => row.map((v) => v.toNumber())),
    divisors: divDec.map((v) => v.toNumber()),
    rMatrix: rDec.map((row) => row.map((v) => v.toNumber())),
    yMatrix: yDec.map((row) => row.map((v) => v.toNumber())),
    idealPositive: aPlusDec.map((v) => v.toNumber()),
    idealNegative: aNegDec.map((v) => v.toNumber()),
    rankings,
    byVendorCode,
  };
}
