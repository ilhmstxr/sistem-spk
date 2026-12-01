export type AttributeType = "BENEFIT" | "COST";
export type VendorDataType = "ACTUAL" | "SIMULATION";
export type WeightMode = "AHP" | "CUSTOM";

export interface DssCriterionInput {
  id?: string;
  code: string;
  name: string;
  attributeType: AttributeType;
  sortOrder?: number;
}

export interface AhpPairwiseInput {
  rowCode: string;
  colCode: string;
  value: number;
}

export type AhpInput = AhpPairwiseInput[] | number[][];

export interface DssVendorInput {
  id?: string;
  code: string;
  name: string;
  dataType: VendorDataType;
  picInfo?: string | null;
  /** Scores aligned by criterion code: { [criterionCode]: number } */
  scores: Record<string, number>;
}

export interface AhpResult {
  criteriaCodes: string[];
  criteriaCount: number;
  matrixA: number[][];
  columnSums: number[];
  normalizedMatrix: number[][];
  rowSums: number[];
  weights: number[];
  weightsByCode: Record<string, number>;
  weightedSum: number[];
  consistencyVector: number[];
  lambdaMax: number;
  ci: number;
  ri: number;
  cr: number;
  isConsistent: boolean;
  warning?: string;
}

export interface TopsisRankingItem {
  vendorId?: string;
  code: string;
  name: string;
  dataType: VendorDataType;
  picInfo?: string | null;
  dPlus: number;
  dMinus: number;
  score: number;
  /** Full 20-digit Decimal string for exact tie-breaking */
  scoreRaw: string;
  rank: number;
}

export interface TopsisResult {
  criteriaCodes: string[];
  vendorCodes: string[];
  rawMatrix: number[][];
  divisors: number[];
  rMatrix: number[][];
  yMatrix: number[][];
  idealPositive: number[];
  idealNegative: number[];
  rankings: TopsisRankingItem[];
  byVendorCode: Record<string, TopsisRankingItem>;
}

export interface SawRankingItem {
  vendorId?: string;
  code: string;
  name: string;
  dataType: VendorDataType;
  score: number;
  scoreRaw: string;
  rank: number;
}

export interface SawResult {
  criteriaCodes: string[];
  vendorCodes: string[];
  maxValues: number[];
  minValues: number[];
  rMatrix: number[][];
  weightedMatrix: number[][];
  rankings: SawRankingItem[];
  byVendorCode: Record<string, SawRankingItem>;
}

export interface MethodComparisonItem {
  code: string;
  name: string;
  dataType: VendorDataType;
  topsisScore: number;
  topsisRank: number;
  sawScore: number;
  sawRank: number;
  rankDelta: number;
}

export interface DssEvaluationResult {
  weightMode: WeightMode;
  activeWeights: number[];
  activeWeightsByCode: Record<string, number>;
  ahp: AhpResult;
  topsis: TopsisResult;
  saw: SawResult;
  comparison: MethodComparisonItem[];
}

export interface SensitivityItem {
  code: string;
  name: string;
  dataType: VendorDataType;
  baselineTopsisScore: number;
  baselineTopsisRank: number;
  simulatedTopsisScore: number;
  simulatedTopsisRank: number;
  topsisRankDelta: number;
  baselineSawScore: number;
  baselineSawRank: number;
  simulatedSawScore: number;
  simulatedSawRank: number;
  sawRankDelta: number;
}

export interface SensitivityResult {
  weights: number[];
  weightsByCode: Record<string, number>;
  topsis: TopsisResult;
  saw: SawResult;
  comparison: SensitivityItem[];
}
