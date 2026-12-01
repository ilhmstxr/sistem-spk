"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Lock,
  Scale,
  Sliders,
  SlidersHorizontal,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { StepGate } from "@/components/ui/StepGate";
import { formatSaatyFraction, SAATY_SCALE_OPTIONS } from "@/core/dss-engine";
import { formatNumberId, formatPercentId } from "@/lib/format";
import {
  getPairwiseLookup,
  useDssResults,
  useDssStore,
} from "@/stores/useDssStore";

function matchClosestOption(val: number): string {
  let closest = SAATY_SCALE_OPTIONS[0];
  let bestDiff = Math.abs(val - closest.value);
  for (const opt of SAATY_SCALE_OPTIONS) {
    const diff = Math.abs(val - opt.value);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = opt;
    }
  }
  return String(closest.value);
}

export default function AhpAndCustomWeightsPage() {
  const router = useRouter();
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const vendors = useDssStore((s) => s.vendors);
  const pairwise = useDssStore((s) => s.pairwise);
  const weightMode = useDssStore((s) => s.weightMode);
  const customWeights = useDssStore((s) => s.customWeights);
  const isSaving = useDssStore((s) => s.isSaving);

  const setWeightMode = useDssStore((s) => s.setWeightMode);
  const setPairwiseValue = useDssStore((s) => s.setPairwiseValue);
  const setCustomWeight = useDssStore((s) => s.setCustomWeight);
  const normalizeCustomWeights = useDssStore((s) => s.normalizeCustomWeights);
  const copyAhpToCustomWeights = useDssStore((s) => s.copyAhpToCustomWeights);
  const confirmWeightsAndSave = useDssStore((s) => s.confirmWeightsAndSave);

  const { allEvaluation, customWeightSum, step1Ready } = useDssResults();

  if (!period || !step1Ready) {
    return (
      <StepGate
        title="Tahap 2 Belum Terbuka"
        description="Unggah minimal 2 kriteria melalui template Excel pada Tahap 1 terlebih dahulu sebelum melakukan pembobotan AHP atau Custom Bobot per kategori."
        actionHref="/"
        actionLabel="Kembali ke Tahap 1 (Upload Template)"
      />
    );
  }

  const isLocked = period.status === "LOCKED";
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  const pairLookup = getPairwiseLookup(sortedCriteria, pairwise);
  const { ahp } = allEvaluation;

  const customSumValid = Math.abs(customWeightSum - 1) <= 0.005;
  const canProceedToStep3 =
    weightMode === "CUSTOM" ? customWeightSum > 0 : ahp.isConsistent;

  const handleConfirmAndNext = async () => {
    const ok = await confirmWeightsAndSave("Procurement Staff");
    if (ok) {
      if (vendors.length === 0) {
        router.push("/vendors");
      } else {
        router.push("/simulation");
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
            Tahap 2 dari 3 — Pembobotan Kriteria
          </span>
          <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Pembobotan AHP &amp; Custom Bobot per Kategori
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tentukan bobot kriteria melalui Matriks Perbandingan Berpasangan AHP atau atur langsung
            persentase bobot per kategori sebelum lanjut ke perhitungan <strong>SAW vs TOPSIS</strong>.
          </p>
        </div>

        {isLocked && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            Terkunci (LOCKED)
          </div>
        )}
      </div>

      {/* Mode Switcher: AHP vs Custom Category Weights */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => setWeightMode("AHP")}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
            weightMode === "AHP"
              ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
              : "border-slate-200 bg-white hover:bg-slate-50"
          } disabled:cursor-not-allowed`}
        >
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              weightMode === "AHP" ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              Mode 1 — Perhitungan AHP (Matriks Saaty 1–9)
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Bandingkan pasangan kriteria segitiga atas secara objektif dan uji konsistensi CR &lt;= 0,10.
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={isLocked}
          onClick={() => setWeightMode("CUSTOM")}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
            weightMode === "CUSTOM"
              ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
              : "border-slate-200 bg-white hover:bg-slate-50"
          } disabled:cursor-not-allowed`}
        >
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              weightMode === "CUSTOM" ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              Mode 2 — Custom Bobot per Kategori (%)
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Atur langsung bobot tiap kriteria secara manual dengan slider/persentase dan auto-normalisasi 100%.
            </p>
          </div>
        </button>
      </div>

      {/* MODE 1: AHP PAIRWISE MATRIX */}
      {weightMode === "AHP" && (
        <>
          {/* Consistency Guard */}
          <div
            className={`rounded-xl border p-5 ${
              ahp.isConsistent
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-rose-300 bg-rose-50"
            }`}
          >
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-3">
                {ahp.isConsistent ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {ahp.isConsistent
                      ? "Uji Konsistensi Matriks AHP VALID (CR <= 0,10)"
                      : "Matriks AHP TIDAK KONSISTEN (CR > 0,10)"}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {ahp.isConsistent
                      ? "Bobot prioritas AHP sah untuk dilanjutkan ke perhitungan TOPSIS & SAW."
                      : ahp.warning}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-400">Lambda Max</div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatNumberId(ahp.lambdaMax, 6)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-400">CI</div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatNumberId(ahp.ci, 6)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-400">
                    RI (n={ahp.criteriaCount})
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatNumberId(ahp.ri, 2)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-400">CR</div>
                  <div
                    className={`font-mono text-sm font-bold tabular-nums ${
                      ahp.isConsistent ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {formatNumberId(ahp.cr, 6)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Matrix */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="sticky left-0 z-10 min-w-[200px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs font-bold uppercase text-slate-600">
                      Kriteria (Baris vs Kolom)
                    </th>
                    {sortedCriteria.map((col) => (
                      <th
                        key={col.code}
                        className="min-w-[115px] px-3 py-3 text-center font-mono text-xs font-bold text-slate-800"
                        title={col.name}
                      >
                        <div>{col.code}</div>
                        <div className="max-w-[110px] truncate font-sans text-[11px] font-normal text-slate-500">
                          {col.name}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCriteria.map((row, i) => (
                    <tr key={row.code} className="hover:bg-slate-50/40">
                      <th className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2.5 text-left font-medium text-slate-900">
                        <span className="mr-1.5 font-mono text-xs font-bold text-teal-700">
                          {row.code}
                        </span>
                        <span className="text-xs">{row.name}</span>
                      </th>

                      {sortedCriteria.map((col, j) => {
                        if (i === j) {
                          return (
                            <td
                              key={col.code}
                              className="bg-slate-100 px-3 py-2.5 text-center font-mono text-xs font-bold text-slate-500 tabular-nums"
                            >
                              1
                            </td>
                          );
                        }

                        if (i < j) {
                          const val = pairLookup.get(`${row.code}::${col.code}`) ?? 1;
                          return (
                            <td key={col.code} className="bg-teal-50/30 px-2 py-2 text-center">
                              <select
                                disabled={isLocked}
                                value={matchClosestOption(val)}
                                onChange={(e) =>
                                  setPairwiseValue(row.code, col.code, Number(e.target.value))
                                }
                                className="w-full rounded-md border border-teal-200 bg-white px-2 py-1.5 text-center font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
                              >
                                {SAATY_SCALE_OPTIONS.map((opt) => (
                                  <option key={opt.shortLabel} value={String(opt.value)}>
                                    {opt.shortLabel}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        }

                        const lowerVal = ahp.matrixA[i]?.[j] ?? 1;
                        return (
                          <td
                            key={col.code}
                            className="bg-slate-50 px-3 py-2.5 text-center font-mono text-xs text-slate-500 tabular-nums"
                          >
                            <div>{formatSaatyFraction(lowerVal)}</div>
                            <div className="text-[10px] text-slate-400">
                              ({formatNumberId(lowerVal, 4)})
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50 font-mono text-xs font-bold text-slate-700">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 py-2.5">
                      Jumlah Kolom (Sj)
                    </td>
                    {ahp.columnSums.map((sum, idx) => (
                      <td key={idx} className="px-3 py-2.5 text-center tabular-nums">
                        {formatNumberId(sum, 4)}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}

      {/* MODE 2: CUSTOM CATEGORY WEIGHTS */}
      {weightMode === "CUSTOM" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Pengaturan Bobot Custom per Kategori Kriteria
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Masukkan bobot persentase (0–100%) per kategori. Jika total belum tepat 100%, klik{" "}
                <strong>Auto-Normalisasi ke 100%</strong>.
              </p>
            </div>

            {!isLocked && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyAhpToCustomWeights(ahp.weightsByCode)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin dari Hasil AHP</span>
                </button>
                <button
                  type="button"
                  onClick={normalizeCustomWeights}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100"
                >
                  <Scale className="h-3.5 w-3.5" />
                  <span>Auto-Normalisasi ke 100%</span>
                </button>
              </div>
            )}
          </div>

          <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-700">Total Input Bobot Custom:</span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                customSumValid ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {formatPercentId(customWeightSum, 2)}{" "}
              {customSumValid ? "(Tepat 100%)" : "(Akan dinormalisasi ke 100% saat disimpan)"}
            </span>
          </div>

          <div className="space-y-3">
            {sortedCriteria.map((c, idx) => {
              const rawDec = customWeights[c.code] ?? 0;
              const pctValue = Number((rawDec * 100).toFixed(2));
              const effectiveW = allEvaluation.activeWeights[idx] ?? 0;

              return (
                <div
                  key={c.code}
                  className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-4">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {c.code}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{c.name}</span>
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <input
                      type="range"
                      disabled={isLocked}
                      min={0}
                      max={100}
                      step={0.5}
                      value={pctValue}
                      onChange={(e) => setCustomWeight(c.code, Number(e.target.value) / 100)}
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 sm:col-span-3">
                    <div className="relative w-24">
                      <input
                        type="number"
                        disabled={isLocked}
                        min={0}
                        max={100}
                        step={0.5}
                        value={pctValue}
                        onChange={(e) =>
                          setCustomWeight(c.code, (Number(e.target.value) || 0) / 100)
                        }
                        className="w-full rounded-lg border border-slate-300 py-1.5 pl-2.5 pr-6 text-right font-mono text-xs font-bold text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                        %
                      </span>
                    </div>
                    <div
                      className="w-20 text-right font-mono text-[11px] text-slate-500 tabular-nums"
                      title="Bobot efektif ternormalisasi"
                    >
                      W={formatNumberId(effectiveW, 4)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Weights Summary Cards */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">
          Ringkasan Bobot Aktif yang Akan Dipakai di TOPSIS &amp; SAW (
          {weightMode === "CUSTOM" ? "Custom Kategori" : "Eigen Vector AHP"})
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sortedCriteria.map((c, idx) => {
            const w = allEvaluation.activeWeights[idx] ?? 0;
            return (
              <div key={c.code} className="rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-700">{c.code}</span>
                  <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                    {formatPercentId(w, 2)}
                  </span>
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-slate-900">{c.name}</div>
                <div className="mt-2 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatNumberId(w, 6)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 2 -> Step 3 Confirmation CTA */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4 sm:flex-row">
        <div className="text-xs text-slate-700">
          {vendors.length === 0 ? (
            <span>
              <strong>Catatan:</strong> Belum ada data vendor. Setelah menyimpan bobot, Anda akan
              diarahkan ke halaman <strong>Matriks Vendor</strong> untuk mengisi/import vendor.
            </span>
          ) : (
            <span>
              Siap memproses <strong>{vendors.length} vendor</strong> menggunakan{" "}
              <strong>{weightMode === "CUSTOM" ? "Custom Bobot Kategori" : "Bobot AHP"}</strong>{" "}
              ke perhitungan <strong>SAW vs TOPSIS</strong>.
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!canProceedToStep3 || isSaving}
          onClick={handleConfirmAndNext}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-teal-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>
            {isSaving
              ? "Menyimpan..."
              : vendors.length === 0
              ? "Simpan Bobot & Isi Data Vendor"
              : "Simpan Bobot & Lanjut ke Tahap 3 (SAW vs TOPSIS)"}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
