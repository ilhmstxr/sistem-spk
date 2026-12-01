import Decimal from "decimal.js";

// Configure global high-precision arithmetic (20 significant digits)
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export const CR_THRESHOLD = 0.1;

/**
 * Saaty Random Index (RI) table for matrix orders n = 1..15
 */
export const SAATY_RI: Record<number, number> = {
  1: 0.0,
  2: 0.0,
  3: 0.58,
  4: 0.9,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
  11: 1.51,
  12: 1.48,
  13: 1.56,
  14: 1.57,
  15: 1.59,
};

export interface SaatyScaleOption {
  value: number;
  label: string;
  shortLabel: string;
  reciprocalFraction: string;
}

/**
 * Discrete Saaty scale values from 1/9 to 9 for pairwise dropdowns.
 */
export const SAATY_SCALE_OPTIONS: SaatyScaleOption[] = [
  { value: 9, label: "9 — Mutlak lebih penting", shortLabel: "9", reciprocalFraction: "9" },
  { value: 8, label: "8 — Sangat kuat menuju mutlak", shortLabel: "8", reciprocalFraction: "8" },
  { value: 7, label: "7 — Sangat kuat lebih penting", shortLabel: "7", reciprocalFraction: "7" },
  { value: 6, label: "6 — Kuat menuju sangat kuat", shortLabel: "6", reciprocalFraction: "6" },
  { value: 5, label: "5 — Lebih penting (kuat)", shortLabel: "5", reciprocalFraction: "5" },
  { value: 4, label: "4 — Cukup menuju kuat", shortLabel: "4", reciprocalFraction: "4" },
  { value: 3, label: "3 — Sedikit lebih penting", shortLabel: "3", reciprocalFraction: "3" },
  { value: 2, label: "2 — Sama menuju sedikit lebih penting", shortLabel: "2", reciprocalFraction: "2" },
  { value: 1, label: "1 — Sama penting", shortLabel: "1", reciprocalFraction: "1" },
  { value: 1 / 2, label: "1/2 — Kebalikan (2)", shortLabel: "1/2", reciprocalFraction: "1/2" },
  { value: 1 / 3, label: "1/3 — Kebalikan (3)", shortLabel: "1/3", reciprocalFraction: "1/3" },
  { value: 1 / 4, label: "1/4 — Kebalikan (4)", shortLabel: "1/4", reciprocalFraction: "1/4" },
  { value: 1 / 5, label: "1/5 — Kebalikan (5)", shortLabel: "1/5", reciprocalFraction: "1/5" },
  { value: 1 / 6, label: "1/6 — Kebalikan (6)", shortLabel: "1/6", reciprocalFraction: "1/6" },
  { value: 1 / 7, label: "1/7 — Kebalikan (7)", shortLabel: "1/7", reciprocalFraction: "1/7" },
  { value: 1 / 8, label: "1/8 — Kebalikan (8)", shortLabel: "1/8", reciprocalFraction: "1/8" },
  { value: 1 / 9, label: "1/9 — Kebalikan (9)", shortLabel: "1/9", reciprocalFraction: "1/9" },
];

/**
 * Snaps stored DECIMAL(18,8) values like 0.33333333 back to exact Decimal(1).div(3)
 * so DB round-trips preserve full 20-digit Saaty reciprocals.
 */
export function toExactSaatyDecimal(raw: number | string | Decimal): Decimal {
  const d = raw instanceof Decimal ? raw : new Decimal(raw);
  for (let k = 1; k <= 9; k++) {
    const exactInt = new Decimal(k);
    if (d.minus(exactInt).abs().lte(1e-6)) {
      return exactInt;
    }
    const exactRecip = new Decimal(1).div(k);
    if (d.minus(exactRecip).abs().lte(1e-6)) {
      return exactRecip;
    }
  }
  return d;
}

export function formatSaatyFraction(val: number): string {
  for (let k = 1; k <= 9; k++) {
    if (Math.abs(val - k) < 1e-6) return String(k);
    if (Math.abs(val - 1 / k) < 1e-6) return `1/${k}`;
  }
  return Number(val.toFixed(4)).toString().replace(".", ",");
}
