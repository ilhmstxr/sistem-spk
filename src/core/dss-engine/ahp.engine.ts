import Decimal from "decimal.js";
import { CR_THRESHOLD, SAATY_RI, toExactSaatyDecimal } from "./constants";
import type { AhpInput, AhpResult, DssCriterionInput } from "./types";

/**
 * Calculates AHP priority weights, consistency index, and consistency ratio
 * from either upper-triangle pairs or a full 2D comparison matrix.
 */
export function calculateAhp(
  criteria: DssCriterionInput[],
  pairwiseInput: AhpInput
): AhpResult {
  const n = criteria.length;
  const criteriaCodes = criteria.map((c) => c.code);

  if (n === 0) {
    return {
      criteriaCodes: [],
      criteriaCount: 0,
      matrixA: [],
      columnSums: [],
      normalizedMatrix: [],
      rowSums: [],
      weights: [],
      weightsByCode: {},
      weightedSum: [],
      consistencyVector: [],
      lambdaMax: 0,
      ci: 0,
      ri: 0,
      cr: 0,
      isConsistent: true,
    };
  }

  const codeIndex = new Map<string, number>(
    criteriaCodes.map((code, idx) => [code, idx])
  );

  // Build n x n matrix in Decimal precision
  const A: Decimal[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? new Decimal(1) : new Decimal(1)))
  );

  if (Array.isArray(pairwiseInput) && pairwiseInput.length > 0 && Array.isArray(pairwiseInput[0])) {
    // 2D matrix input: use upper triangle as authoritative and enforce exact 1 / a_ji on lower triangle
    const rawMatrix = pairwiseInput as number[][];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const val = rawMatrix[i]?.[j];
        if (typeof val === "number" && Number.isFinite(val) && val > 0) {
          const exact = toExactSaatyDecimal(val);
          A[i][j] = exact;
          A[j][i] = new Decimal(1).div(exact);
        } else {
          // Fallback to reciprocal if only lower triangle was populated
          const lower = rawMatrix[j]?.[i];
          if (typeof lower === "number" && Number.isFinite(lower) && lower > 0) {
            const exactLower = toExactSaatyDecimal(lower);
            A[j][i] = exactLower;
            A[i][j] = new Decimal(1).div(exactLower);
          }
        }
      }
    }
  } else {
    // Pairwise list input
    const pairs = pairwiseInput as { rowCode: string; colCode: string; value: number }[];
    for (const pair of pairs) {
      const i = codeIndex.get(pair.rowCode);
      const j = codeIndex.get(pair.colCode);
      if (i === undefined || j === undefined || i === j) continue;
      if (!Number.isFinite(pair.value) || pair.value <= 0) continue;

      const exact = toExactSaatyDecimal(pair.value);
      if (i < j) {
        A[i][j] = exact;
        A[j][i] = new Decimal(1).div(exact);
      } else {
        A[j][i] = new Decimal(1).div(exact);
        A[i][j] = exact;
      }
    }
  }

  // Ensure diagonal = 1
  for (let i = 0; i < n; i++) {
    A[i][i] = new Decimal(1);
  }

  // 1. Column sums Sj
  const colSumsDec: Decimal[] = Array.from({ length: n }, (_, j) => {
    let sum = new Decimal(0);
    for (let i = 0; i < n; i++) {
      sum = sum.plus(A[i][j]);
    }
    return sum;
  });

  // 2. Normalized matrix a_bar[i][j] = A[i][j] / Sj
  const normDec: Decimal[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => A[i][j].div(colSumsDec[j]))
  );

  // 3. Row sums & Priority weights Wi = (1/n) * sum(a_bar[i][j])
  const rowSumsDec: Decimal[] = normDec.map((row) =>
    row.reduce((acc, v) => acc.plus(v), new Decimal(0))
  );
  const weightsDec: Decimal[] = rowSumsDec.map((rs) => rs.div(n));

  // 4. Weighted Sum WSi = sum_j(A[i][j] * W[j]) & Consistency Vector CVi = WSi / Wi
  const wsDec: Decimal[] = A.map((row) =>
    row.reduce((acc, aij, j) => acc.plus(aij.times(weightsDec[j])), new Decimal(0))
  );
  const cvDec: Decimal[] = wsDec.map((ws, i) =>
    weightsDec[i].isZero() ? new Decimal(0) : ws.div(weightsDec[i])
  );

  // 5. Lambda Max, CI, RI, CR
  const lambdaMaxDec = cvDec
    .reduce((acc, v) => acc.plus(v), new Decimal(0))
    .div(n);

  let ciDec = new Decimal(0);
  let riDec = new Decimal(SAATY_RI[n] ?? 1.59);
  let crDec = new Decimal(0);
  let isConsistent = true;

  if (n > 2) {
    ciDec = lambdaMaxDec.minus(n).div(n - 1);
    crDec = riDec.isZero() ? new Decimal(0) : ciDec.div(riDec);
    isConsistent = crDec.lte(CR_THRESHOLD);
  } else {
    riDec = new Decimal(0);
  }

  const weights = weightsDec.map((w) => w.toNumber());
  const weightsByCode: Record<string, number> = {};
  criteriaCodes.forEach((code, idx) => {
    weightsByCode[code] = weights[idx];
  });

  return {
    criteriaCodes,
    criteriaCount: n,
    matrixA: A.map((row) => row.map((v) => v.toNumber())),
    columnSums: colSumsDec.map((v) => v.toNumber()),
    normalizedMatrix: normDec.map((row) => row.map((v) => v.toNumber())),
    rowSums: rowSumsDec.map((v) => v.toNumber()),
    weights,
    weightsByCode,
    weightedSum: wsDec.map((v) => v.toNumber()),
    consistencyVector: cvDec.map((v) => v.toNumber()),
    lambdaMax: lambdaMaxDec.toNumber(),
    ci: ciDec.toNumber(),
    ri: riDec.toNumber(),
    cr: crDec.toNumber(),
    isConsistent,
    warning: isConsistent
      ? undefined
      : `Rasio Konsistensi (CR = ${crDec.toFixed(6)}) melebihi batas maksimum 0,10. Silakan tinjau ulang matriks perbandingan berpasangan.`,
  };
}
