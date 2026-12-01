"use client";

import { useMemo } from "react";
import { create } from "zustand";
import {
  evaluateDss,
  type AttributeType,
  type DssEvaluationResult,
  type VendorDataType,
  type WeightMode,
} from "@/core/dss-engine";

export type VendorFilterScope = "ALL" | "ACTUAL" | "SIMULATION";

export interface PeriodListItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  status: "DRAFT" | "LOCKED";
  weightMode: WeightMode;
  weightsConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  criteriaCount: number;
  vendorCount: number;
  cr: number | null;
  isConsistent: boolean | null;
}

export interface StorePeriod {
  id: string;
  code: string;
  title: string;
  description: string | null;
  status: "DRAFT" | "LOCKED";
  weightMode: WeightMode;
  weightsConfirmed: boolean;
  updatedAt: string;
}

export interface StoreCriterion {
  id?: string;
  code: string;
  name: string;
  attributeType: AttributeType;
  sortOrder: number;
  scaleRubric: Record<string, string>;
}

export interface StorePairwise {
  rowCode: string;
  colCode: string;
  value: number;
}

export interface StoreVendor {
  id?: string;
  code: string;
  name: string;
  dataType: VendorDataType;
  picInfo?: string | null;
  scores: Record<string, number>;
}

interface DssState {
  periods: PeriodListItem[];
  activePeriodId: string | null;
  period: StorePeriod | null;
  criteria: StoreCriterion[];
  pairwise: StorePairwise[];
  vendors: StoreVendor[];
  weightMode: WeightMode;
  customWeights: Record<string, number>;
  weightsConfirmed: boolean;
  vendorFilter: VendorFilterScope;
  isDirty: boolean;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  bootstrapPayloadBytes: number;

  // Actions
  initialize: (preferredPeriodId?: string) => Promise<void>;
  refreshPeriods: () => Promise<PeriodListItem[]>;
  selectPeriod: (periodId: string) => Promise<void>;
  setVendorFilter: (scope: VendorFilterScope) => void;

  // Step 1: Upload Master Excel (Criteria + Vendors)
  uploadMasterDataset: (payload: {
    code: string;
    title: string;
    description?: string | null;
    criteria: StoreCriterion[];
    vendors: StoreVendor[];
    useActivePeriod?: boolean;
  }) => Promise<boolean>;

  // Step 2: Weighting Mode (AHP vs Custom Category Weights)
  setWeightMode: (mode: WeightMode) => void;
  setCustomWeight: (criterionCode: string, weightDecimal: number) => void;
  normalizeCustomWeights: () => void;
  copyAhpToCustomWeights: (ahpWeightsByCode: Record<string, number>) => void;
  confirmWeightsAndSave: (actorName?: string) => Promise<boolean>;

  // Period management
  createPeriod: (payload: {
    code: string;
    title: string;
    description?: string | null;
    cloneFromPeriodId?: string;
  }) => Promise<string | null>;
  updateDraftPeriod: (
    periodId: string,
    payload: { title?: string; description?: string | null }
  ) => Promise<boolean>;
  deleteDraftPeriod: (periodId: string) => Promise<boolean>;
  syncToDatabase: (actorName?: string) => Promise<boolean>;
  lockPeriod: (actorName?: string) => Promise<{ ok: boolean; message?: string }>;

  // Criteria mutations (DRAFT only)
  addCriterion: (input: Omit<StoreCriterion, "sortOrder">) => void;
  updateCriterion: (code: string, patch: Partial<StoreCriterion>) => void;
  deleteCriterion: (code: string) => void;

  // Pairwise mutation (DRAFT only)
  setPairwiseValue: (rowCode: string, colCode: string, value: number) => void;

  // Vendor & score mutations (DRAFT only)
  addVendor: (vendor: StoreVendor) => void;
  updateVendor: (code: string, patch: Partial<Omit<StoreVendor, "scores">>) => void;
  deleteVendor: (code: string) => void;
  setVendorScore: (vendorCode: string, criterionCode: string, score: number) => void;
  applyImportedVendors: (imported: StoreVendor[], mode: "replace" | "merge") => void;
  clearError: () => void;
}

function pairKey(a: string, b: string): string {
  return `${a}::${b}`;
}

function buildDefaultPairwise(criteria: StoreCriterion[]): StorePairwise[] {
  const sorted = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  const result: StorePairwise[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      result.push({ rowCode: sorted[i].code, colCode: sorted[j].code, value: 1 });
    }
  }
  return result;
}

function buildEqualCustomWeights(criteria: StoreCriterion[]): Record<string, number> {
  const n = criteria.length;
  const map: Record<string, number> = {};
  if (n === 0) return map;
  const w = Number((1 / n).toFixed(6));
  criteria.forEach((c) => {
    map[c.code] = w;
  });
  return map;
}

export const useDssStore = create<DssState>((set, get) => ({
  periods: [],
  activePeriodId: null,
  period: null,
  criteria: [],
  pairwise: [],
  vendors: [],
  weightMode: "AHP",
  customWeights: {},
  weightsConfirmed: false,
  vendorFilter: "ALL",
  isDirty: false,
  isLoading: true,
  isSaving: false,
  error: null,
  bootstrapPayloadBytes: 0,

  clearError: () => set({ error: null }),

  setVendorFilter: (scope) => set({ vendorFilter: scope }),

  refreshPeriods: async () => {
    const res = await fetch("/api/v1/periods", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message || "Gagal memuat daftar periode.");
    }
    const list: PeriodListItem[] = json.data;
    set({ periods: list });
    return list;
  },

  initialize: async (preferredPeriodId) => {
    set({ isLoading: true, error: null });
    try {
      const list = await get().refreshPeriods();
      if (list.length === 0) {
        set({
          isLoading: false,
          period: null,
          activePeriodId: null,
          criteria: [],
          pairwise: [],
          vendors: [],
          weightMode: "AHP",
          customWeights: {},
          weightsConfirmed: false,
          isDirty: false,
        });
        return;
      }
      const target =
        (preferredPeriodId && list.find((p) => p.id === preferredPeriodId)) || list[0];
      await get().selectPeriod(target.id);
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : "Gagal memuat data awal.",
      });
    }
  },

  selectPeriod: async (periodId) => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetch(`/api/v1/periods/${periodId}/bootstrap`, {
        cache: "no-store",
      });
      const text = await res.text();
      const json = JSON.parse(text);
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal memuat data periode.");
      }
      const d = json.data;
      set({
        activePeriodId: periodId,
        period: d.period,
        criteria: d.criteria,
        pairwise: d.pairwise,
        vendors: d.vendors,
        weightMode: d.period.weightMode === "CUSTOM" ? "CUSTOM" : "AHP",
        customWeights: d.customWeights || buildEqualCustomWeights(d.criteria),
        weightsConfirmed: Boolean(d.period.weightsConfirmed),
        isDirty: false,
        isLoading: false,
        bootstrapPayloadBytes: new Blob([text]).size,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : "Gagal bootstrap periode.",
      });
    }
  },

  uploadMasterDataset: async ({
    code,
    title,
    description,
    criteria,
    vendors,
    useActivePeriod = false,
  }) => {
    set({ isSaving: true, error: null });
    try {
      let targetPeriodId = useActivePeriod ? get().period?.id : undefined;

      if (!targetPeriodId || get().period?.status === "LOCKED") {
        const createdId = await get().createPeriod({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          description: description?.trim() || null,
        });
        if (!createdId) {
          set({ isSaving: false });
          return false;
        }
        targetPeriodId = createdId;
      }

      const defaultPairwise = buildDefaultPairwise(criteria);
      const equalCustom = buildEqualCustomWeights(criteria);

      set({
        criteria,
        pairwise: defaultPairwise,
        vendors,
        weightMode: "AHP",
        customWeights: equalCustom,
        weightsConfirmed: false,
        isDirty: true,
      });

      const ok = await get().syncToDatabase("Procurement Staff");
      set({ isSaving: false });
      return ok;
    } catch (err) {
      set({
        isSaving: false,
        error: err instanceof Error ? err.message : "Gagal memproses upload template.",
      });
      return false;
    }
  },

  setWeightMode: (mode) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      return {
        weightMode: mode,
        isDirty: true,
      };
    }),

  setCustomWeight: (criterionCode, weightDecimal) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const safeVal = Math.max(0, Math.min(1, Number.isFinite(weightDecimal) ? weightDecimal : 0));
      return {
        customWeights: { ...s.customWeights, [criterionCode]: safeVal },
        isDirty: true,
      };
    }),

  normalizeCustomWeights: () =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const codes = s.criteria.map((c) => c.code);
      const total = codes.reduce((acc, code) => acc + (s.customWeights[code] ?? 0), 0);
      const next: Record<string, number> = {};
      if (total <= 0) {
        const eq = codes.length > 0 ? 1 / codes.length : 0;
        codes.forEach((c) => (next[c] = Number(eq.toFixed(6))));
      } else {
        codes.forEach((c) => {
          next[c] = Number(((s.customWeights[c] ?? 0) / total).toFixed(6));
        });
      }
      return { customWeights: next, isDirty: true };
    }),

  copyAhpToCustomWeights: (ahpWeightsByCode) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const next: Record<string, number> = {};
      s.criteria.forEach((c) => {
        next[c.code] = Number((ahpWeightsByCode[c.code] ?? 0).toFixed(6));
      });
      return { customWeights: next, isDirty: true };
    }),

  confirmWeightsAndSave: async (actorName = "Procurement Staff") => {
    const state = get();
    if (!state.period) return false;
    if (state.period.status === "LOCKED") return true;

    if (state.weightMode === "CUSTOM") {
      get().normalizeCustomWeights();
    }
    set({ weightsConfirmed: true, isDirty: true });
    return await get().syncToDatabase(actorName);
  },

  createPeriod: async (payload) => {
    set({ isSaving: true, error: null });
    try {
      const res = await fetch("/api/v1/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal membuat periode.");
      }
      await get().refreshPeriods();
      await get().selectPeriod(json.data.id);
      set({ isSaving: false });
      return json.data.id as string;
    } catch (err) {
      set({
        isSaving: false,
        error: err instanceof Error ? err.message : "Gagal membuat periode.",
      });
      return null;
    }
  },

  updateDraftPeriod: async (periodId, payload) => {
    set({ isSaving: true, error: null });
    try {
      const res = await fetch(`/api/v1/periods/${periodId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal memperbarui periode.");
      }
      await get().refreshPeriods();
      if (get().period?.id === periodId) {
        set((s) => ({
          period: s.period
            ? {
                ...s.period,
                title: json.data.title,
                description: json.data.description,
              }
            : null,
        }));
      }
      set({ isSaving: false });
      return true;
    } catch (err) {
      set({
        isSaving: false,
        error: err instanceof Error ? err.message : "Gagal memperbarui periode.",
      });
      return false;
    }
  },

  deleteDraftPeriod: async (periodId) => {
    set({ isSaving: true, error: null });
    try {
      const res = await fetch(`/api/v1/periods/${periodId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal menghapus periode.");
      }
      const list = await get().refreshPeriods();
      if (get().activePeriodId === periodId) {
        if (list.length > 0) {
          await get().selectPeriod(list[0].id);
        } else {
          set({
            activePeriodId: null,
            period: null,
            criteria: [],
            pairwise: [],
            vendors: [],
            weightMode: "AHP",
            customWeights: {},
            weightsConfirmed: false,
            isDirty: false,
          });
        }
      }
      set({ isSaving: false });
      return true;
    } catch (err) {
      set({
        isSaving: false,
        error: err instanceof Error ? err.message : "Gagal menghapus periode.",
      });
      return false;
    }
  },

  syncToDatabase: async (actorName = "Procurement Staff") => {
    const {
      period,
      criteria,
      pairwise,
      vendors,
      weightMode,
      customWeights,
      weightsConfirmed,
    } = get();
    if (!period || period.status === "LOCKED") return false;

    set({ isSaving: true, error: null });
    try {
      const res = await fetch(`/api/v1/periods/${period.id}/sync`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorName,
          weightMode,
          weightsConfirmed,
          customWeights,
          criteria: criteria.map((c, idx) => ({
            code: c.code,
            name: c.name,
            attributeType: "BENEFIT",
            sortOrder: idx + 1,
            scaleRubric: c.scaleRubric,
          })),
          pairwise,
          vendors: vendors.map((v) => ({
            code: v.code,
            name: v.name,
            dataType: v.dataType,
            picInfo: v.picInfo ?? null,
            scores: v.scores,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal menyimpan ke database.");
      }
      await get().refreshPeriods();
      set({
        isDirty: false,
        isSaving: false,
        period: {
          ...period,
          weightMode,
          weightsConfirmed,
          updatedAt: json.data.syncedAt,
        },
      });
      return true;
    } catch (err) {
      set({
        isSaving: false,
        error: err instanceof Error ? err.message : "Gagal sinkronisasi ke database.",
      });
      return false;
    }
  },

  lockPeriod: async (actorName = "Kepala Bagian Supply Chain") => {
    const { period, isDirty } = get();
    if (!period) return { ok: false, message: "Tidak ada periode aktif." };
    if (period.status === "LOCKED") {
      return { ok: false, message: "Periode sudah terkunci." };
    }

    if (isDirty) {
      const saved = await get().syncToDatabase(actorName);
      if (!saved) {
        return {
          ok: false,
          message: get().error || "Gagal menyimpan perubahan sebelum mengunci.",
        };
      }
    }

    set({ isSaving: true, error: null });
    try {
      const res = await fetch(`/api/v1/periods/${period.id}/lock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorName }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Gagal mengunci periode.");
      }
      await get().refreshPeriods();
      set((s) => ({
        isSaving: false,
        weightsConfirmed: true,
        period: s.period
          ? { ...s.period, status: "LOCKED", weightsConfirmed: true }
          : null,
      }));
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mengunci periode.";
      set({ isSaving: false, error: message });
      return { ok: false, message };
    }
  },

  addCriterion: (input) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      if (s.criteria.length >= 15) return s;
      const cleanCode = input.code.trim().toUpperCase();
      if (s.criteria.some((c) => c.code === cleanCode)) return s;

      const nextCrit: StoreCriterion = {
        ...input,
        code: cleanCode,
        attributeType: "BENEFIT",
        sortOrder: s.criteria.length + 1,
      };
      const newPairwise = [...s.pairwise];
      for (const existing of s.criteria) {
        newPairwise.push({ rowCode: existing.code, colCode: cleanCode, value: 1 });
      }
      const newVendors = s.vendors.map((v) => ({
        ...v,
        scores: { ...v.scores, [cleanCode]: 3 },
      }));
      const nextCriteria = [...s.criteria, nextCrit];
      return {
        criteria: nextCriteria,
        pairwise: newPairwise,
        vendors: newVendors,
        customWeights: {
          ...s.customWeights,
          [cleanCode]: Number((1 / nextCriteria.length).toFixed(6)),
        },
        weightsConfirmed: false,
        isDirty: true,
      };
    }),

  updateCriterion: (code, patch) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      return {
        criteria: s.criteria.map((c) =>
          c.code === code ? { ...c, ...patch, attributeType: "BENEFIT" } : c
        ),
        isDirty: true,
      };
    }),

  deleteCriterion: (code) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      if (s.criteria.length <= 2) return s;
      const remaining = s.criteria
        .filter((c) => c.code !== code)
        .map((c, idx) => ({ ...c, sortOrder: idx + 1 }));
      const nextPairwise = s.pairwise.filter(
        (p) => p.rowCode !== code && p.colCode !== code
      );
      const nextVendors = s.vendors.map((v) => {
        const nextScores = { ...v.scores };
        delete nextScores[code];
        return { ...v, scores: nextScores };
      });
      const nextCustom = { ...s.customWeights };
      delete nextCustom[code];
      return {
        criteria: remaining,
        pairwise: nextPairwise,
        vendors: nextVendors,
        customWeights: nextCustom,
        weightsConfirmed: false,
        isDirty: true,
      };
    }),

  setPairwiseValue: (rowCode, colCode, value) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const idxMap = new Map(s.criteria.map((c, i) => [c.code, i]));
      const rIdx = idxMap.get(rowCode);
      const cIdx = idxMap.get(colCode);
      if (rIdx === undefined || cIdx === undefined || rIdx === cIdx) return s;

      const targetRow = rIdx < cIdx ? rowCode : colCode;
      const targetCol = rIdx < cIdx ? colCode : rowCode;
      const targetVal = rIdx < cIdx ? value : 1 / value;

      const existingIdx = s.pairwise.findIndex(
        (p) => p.rowCode === targetRow && p.colCode === targetCol
      );
      const nextPairwise = [...s.pairwise];
      if (existingIdx >= 0) {
        nextPairwise[existingIdx] = { rowCode: targetRow, colCode: targetCol, value: targetVal };
      } else {
        nextPairwise.push({ rowCode: targetRow, colCode: targetCol, value: targetVal });
      }
      return { pairwise: nextPairwise, isDirty: true };
    }),

  addVendor: (vendor) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const cleanCode = vendor.code.trim().toUpperCase();
      if (s.vendors.some((v) => v.code === cleanCode)) return s;
      const normalizedScores: Record<string, number> = {};
      for (const c of s.criteria) {
        const raw = vendor.scores[c.code] ?? 3;
        normalizedScores[c.code] = Math.min(5, Math.max(1, Number(raw)));
      }
      return {
        vendors: [...s.vendors, { ...vendor, code: cleanCode, scores: normalizedScores }].sort(
          (a, b) => a.code.localeCompare(b.code)
        ),
        isDirty: true,
      };
    }),

  updateVendor: (code, patch) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      return {
        vendors: s.vendors.map((v) => (v.code === code ? { ...v, ...patch } : v)),
        isDirty: true,
      };
    }),

  deleteVendor: (code) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      return {
        vendors: s.vendors.filter((v) => v.code !== code),
        isDirty: true,
      };
    }),

  setVendorScore: (vendorCode, criterionCode, score) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      const clamped = Math.min(5, Math.max(1, Number(score) || 1));
      return {
        vendors: s.vendors.map((v) =>
          v.code === vendorCode
            ? { ...v, scores: { ...v.scores, [criterionCode]: clamped } }
            : v
        ),
        isDirty: true,
      };
    }),

  applyImportedVendors: (imported, mode) =>
    set((s) => {
      if (s.period?.status === "LOCKED") return s;
      if (mode === "replace") {
        return {
          vendors: [...imported].sort((a, b) => a.code.localeCompare(b.code)),
          isDirty: true,
        };
      }
      const map = new Map(s.vendors.map((v) => [v.code, v]));
      for (const item of imported) {
        map.set(item.code, item);
      }
      return {
        vendors: Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code)),
        isDirty: true,
      };
    }),
}));

export function getPairwiseLookup(
  criteria: StoreCriterion[],
  pairwise: StorePairwise[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const p of pairwise) {
    map.set(pairKey(p.rowCode, p.colCode), p.value);
    if (p.value > 0) {
      map.set(pairKey(p.colCode, p.rowCode), 1 / p.value);
    }
  }
  for (const c of criteria) {
    map.set(pairKey(c.code, c.code), 1);
  }
  return map;
}

export interface UseDssResultsOutput {
  allEvaluation: DssEvaluationResult;
  filteredEvaluation: DssEvaluationResult;
  filteredVendors: StoreVendor[];
  computeTimeMs: number;
  customWeightSum: number;
  step1Ready: boolean;
  step2Ready: boolean;
  step3Unlocked: boolean;
}

/**
 * Memoized isomorphic engine hook + 3-step workflow gating flags.
 */
export function useDssResults(): UseDssResultsOutput {
  const criteria = useDssStore((s) => s.criteria);
  const pairwise = useDssStore((s) => s.pairwise);
  const vendors = useDssStore((s) => s.vendors);
  const weightMode = useDssStore((s) => s.weightMode);
  const customWeights = useDssStore((s) => s.customWeights);
  const weightsConfirmed = useDssStore((s) => s.weightsConfirmed);
  const vendorFilter = useDssStore((s) => s.vendorFilter);

  return useMemo(() => {
    const start = typeof performance !== "undefined" ? performance.now() : 0;

    const critInputs = criteria.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      attributeType: c.attributeType,
      sortOrder: c.sortOrder,
    }));

    const allEvaluation = evaluateDss({
      criteria: critInputs,
      pairwise,
      vendors,
      weightMode,
      customWeights,
    });

    const filteredVendors =
      vendorFilter === "ALL"
        ? vendors
        : vendors.filter((v) => v.dataType === vendorFilter);

    const filteredEvaluation =
      vendorFilter === "ALL"
        ? allEvaluation
        : evaluateDss({
            criteria: critInputs,
            pairwise,
            vendors: filteredVendors,
            weightMode,
            customWeights,
          });

    const customWeightSum = criteria.reduce(
      (acc, c) => acc + (customWeights[c.code] ?? 0),
      0
    );

    const step1Ready = criteria.length >= 2;
    const weightsValid =
      weightMode === "CUSTOM"
        ? Math.abs(customWeightSum - 1) <= 0.005
        : allEvaluation.ahp.isConsistent;
    const step2Ready = step1Ready && weightsConfirmed && weightsValid;
    const step3Unlocked = step2Ready && vendors.length >= 1;

    const computeTimeMs =
      typeof performance !== "undefined"
        ? Number((performance.now() - start).toFixed(2))
        : 0;

    return {
      allEvaluation,
      filteredEvaluation,
      filteredVendors,
      computeTimeMs,
      customWeightSum,
      step1Ready,
      step2Ready,
      step3Unlocked,
    };
  }, [criteria, pairwise, vendors, weightMode, customWeights, weightsConfirmed, vendorFilter]);
}
