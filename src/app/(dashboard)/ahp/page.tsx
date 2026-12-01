"use client";

import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";
import {
  formatSaatyFraction,
  SAATY_SCALE_OPTIONS,
} from "@/core/dss-engine";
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

export default function AhpPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const pairwise = useDssStore((s) => s.pairwise);
  const setPairwiseValue = useDssStore((s) => s.setPairwiseValue);
  const { allEvaluation } = useDssResults();

  if (!period) return null;

  const isLocked = period.status === "LOCKED";
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  const pairLookup = getPairwiseLookup(sortedCriteria, pairwise);
  const { ahp } = allEvaluation;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Pembobotan Kriteria AHP (Matriks Perbandingan Berpasangan)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Edit sel segitiga atas (Skala Saaty 1/9 s.d. 9). Segitiga bawah otomatis dihitung
            secara resiprokal eksak (<span className="font-mono">1 / a_ji</span>).
          </p>
        </div>
        {isLocked && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            Terkunci (LOCKED)
          </div>
        )}
      </div>

      {/* Consistency Guard Panel */}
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
                  ? "Uji Konsistensi Matriks VALID (CR <= 0,10)"
                  : "Matriks TIDAK KONSISTEN (CR > 0,10)"}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {ahp.isConsistent
                  ? "Perbandingan berpasangan konsisten secara logis dan memenuhi syarat untuk penguncian periode."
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

      {/* Interactive Pairwise Matrix */}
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
                    <div className="truncate font-sans text-[11px] font-normal text-slate-500 max-w-[110px]">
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
                        title={`Resiprokal eksak = ${formatNumberId(lowerVal, 6)}`}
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

      {/* Live Weights Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">
          Hasil Eigen Vector — Bobot Prioritas Kriteria (W)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sortedCriteria.map((c, idx) => {
            const w = ahp.weights[idx] ?? 0;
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
    </div>
  );
}
