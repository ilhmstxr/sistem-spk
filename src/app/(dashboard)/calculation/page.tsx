"use client";

import { Calculator, FileDown, FileSpreadsheet, Info, X } from "lucide-react";
import { useState } from "react";
import { ScopeToggle } from "@/components/ui/ScopeToggle";
import { StepGate } from "@/components/ui/StepGate";
import type { TopsisRankingItem } from "@/core/dss-engine";
import { exportAuditExcel } from "@/lib/excel-client";
import { formatNumberId } from "@/lib/format";
import { exportExecutivePdfReport } from "@/lib/pdf-report-client";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

type StepTab = "step1" | "step2" | "step3" | "step4" | "step5" | "step6";

const STEP_TABS: { id: StepTab; label: string }[] = [
  { id: "step1", label: "1. Matriks Berpasangan (A)" },
  { id: "step2", label: "2. Normalisasi AHP & CR" },
  { id: "step3", label: "3. Matriks Keputusan (X)" },
  { id: "step4", label: "4. Normalisasi TOPSIS (R)" },
  { id: "step5", label: "5. Terbobot (Y) & A+/A-" },
  { id: "step6", label: "6. Jarak D+/D- & Ranking (Vi)" },
];

export default function CalculationAuditPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const vendorFilter = useDssStore((s) => s.vendorFilter);
  const { allEvaluation, filteredEvaluation, filteredVendors, step1Ready, step2Ready, step3Unlocked } =
    useDssResults();

  const [activeTab, setActiveTab] = useState<StepTab>("step6");
  const [selectedVendor, setSelectedVendor] = useState<TopsisRankingItem | null>(null);

  if (!period || !step1Ready) {
    return (
      <StepGate
        title="Audit Perhitungan Belum Tersedia"
        description="Unggah data kriteria dan vendor melalui template Excel pada Tahap 1 terlebih dahulu."
        actionHref="/"
        actionLabel="Buka Tahap 1 (Upload Template)"
      />
    );
  }

  if (!step2Ready) {
    return (
      <StepGate
        title="Selesaikan Tahap 2 Terlebih Dahulu"
        description="Tentukan bobot kriteria (AHP atau Custom per kategori) lalu klik Simpan Bobot & Lanjut ke Tahap 3 agar audit perhitungan terbuka."
        actionHref="/ahp"
        actionLabel="Buka Tahap 2 (AHP & Custom Bobot)"
      />
    );
  }

  if (!step3Unlocked) {
    return (
      <StepGate
        title="Data Vendor Belum Tersedia"
        description="Tambahkan atau impor minimal 1 data vendor pada Matriks Vendor agar perhitungan TOPSIS dan SAW dapat dijalankan."
        actionHref="/vendors"
        actionLabel="Buka Matriks Vendor"
      />
    );
  }

  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  const { ahp, topsis, saw } = filteredEvaluation;

  const selectedVendorIndex = selectedVendor
    ? filteredVendors.findIndex((v) => v.code === selectedVendor.code)
    : -1;

  return (
    <div className="space-y-5">
      {/* Header & Exports */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Audit Tahapan Perhitungan (Calculation Explorer — Ketentuan D.2)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspeksi transparan seluruh matriks antara AHP &amp; TOPSIS. Klik baris vendor pada
            Tahap 6 untuk membuka substitusi rumus detail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportAuditExcel(period, sortedCriteria, filteredVendors, filteredEvaluation)
            }
            disabled={filteredVendors.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Export Excel Multi-Sheet</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportExecutivePdfReport({
                period,
                criteria: sortedCriteria,
                allEvaluation,
                filteredEvaluation,
                filterScope: vendorFilter,
              })
            }
            disabled={filteredVendors.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98]"
          >
            <FileDown className="h-4 w-4" />
            <span>Export Laporan Eksekutif PDF</span>
          </button>
        </div>
      </div>

      <ScopeToggle />

      {/* 6 Step Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        {STEP_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                active
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {activeTab === "step1" && (
          <div className="overflow-x-auto p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Tahap 1: Matriks Perbandingan Berpasangan Awal (A) &amp; Jumlah Kolom (Sj)
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 text-left font-bold">Kriteria</th>
                  {sortedCriteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-mono font-bold">
                      {c.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {sortedCriteria.map((c, i) => (
                  <tr key={c.code}>
                    <td className="px-3 py-2 font-sans font-semibold text-slate-800">
                      {c.code} — {c.name}
                    </td>
                    {(ahp.matrixA[i] ?? []).map((val, j) => (
                      <td key={j} className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(val, 4)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-mono font-bold tabular-nums">
                  <td className="px-3 py-2.5 font-sans">Jumlah Kolom (Sj)</td>
                  {ahp.columnSums.map((s, j) => (
                    <td key={j} className="px-3 py-2.5 text-right text-teal-800">
                      {formatNumberId(s, 4)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {activeTab === "step2" && (
          <div className="space-y-4 p-4">
            <div className="overflow-x-auto">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Tahap 2: Normalisasi Kolom AHP, Eigen Vector (W), Weighted Sum (WS), &amp; Consistency Vector (CV)
              </h2>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-3 py-2.5 text-left font-bold">Kriteria</th>
                    {sortedCriteria.map((c) => (
                      <th key={c.code} className="px-3 py-2.5 text-right font-mono font-bold">
                        {c.code}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-bold text-teal-800">Bobot (W)</th>
                    <th className="px-3 py-2.5 text-right font-bold">WS (A×W)</th>
                    <th className="px-3 py-2.5 text-right font-bold">CV (WS/W)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {sortedCriteria.map((c, i) => (
                    <tr key={c.code}>
                      <td className="px-3 py-2 font-sans font-semibold text-slate-800">
                        {c.code}
                      </td>
                      {(ahp.normalizedMatrix[i] ?? []).map((val, j) => (
                        <td key={j} className="px-3 py-2 text-right text-slate-600">
                          {formatNumberId(val, 4)}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right font-bold text-teal-800">
                        {formatNumberId(ahp.weights[i] ?? 0, 6)}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(ahp.weightedSum[i] ?? 0, 6)}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(ahp.consistencyVector[i] ?? 0, 6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5">
              <div>
                <div className="text-[11px] text-slate-500">Ordo (n)</div>
                <div className="font-mono text-sm font-bold">{ahp.criteriaCount}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Lambda Max</div>
                <div className="font-mono text-sm font-bold">{formatNumberId(ahp.lambdaMax, 6)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">CI</div>
                <div className="font-mono text-sm font-bold">{formatNumberId(ahp.ci, 6)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">RI</div>
                <div className="font-mono text-sm font-bold">{formatNumberId(ahp.ri, 2)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">CR (Syarat &lt;= 0,10)</div>
                <div
                  className={`font-mono text-sm font-bold ${
                    ahp.isConsistent ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {formatNumberId(ahp.cr, 6)} ({ahp.isConsistent ? "VALID" : "TIDAK VALID"})
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "step3" && (
          <div className="overflow-x-auto p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Tahap 3: Matriks Keputusan Awal (Xij) &amp; Pembagi Normalisasi Euclidean (√ΣXij²)
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 text-left font-bold">Kode</th>
                  <th className="px-3 py-2.5 text-left font-bold">Nama Vendor</th>
                  {sortedCriteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-mono font-bold">
                      {c.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {filteredVendors.map((v, i) => (
                  <tr key={v.code}>
                    <td className="px-3 py-2 font-bold text-slate-900">{v.code}</td>
                    <td className="px-3 py-2 font-sans text-slate-800">{v.name}</td>
                    {(topsis.rawMatrix[i] ?? []).map((val, j) => (
                      <td key={j} className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(val, 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-teal-50/70 font-mono font-bold tabular-nums">
                  <td colSpan={2} className="px-3 py-2.5 font-sans text-teal-900">
                    Pembagi Euclidean (√ΣXij²)
                  </td>
                  {topsis.divisors.map((d, j) => (
                    <td key={j} className="px-3 py-2.5 text-right text-teal-900">
                      {formatNumberId(d, 6)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {activeTab === "step4" && (
          <div className="overflow-x-auto p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Tahap 4: Matriks Ternormalisasi TOPSIS (Rij = Xij / √ΣXij²)
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 text-left font-bold">Kode</th>
                  <th className="px-3 py-2.5 text-left font-bold">Nama Vendor</th>
                  {sortedCriteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-mono font-bold">
                      R_{c.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {filteredVendors.map((v, i) => (
                  <tr key={v.code}>
                    <td className="px-3 py-2 font-bold text-slate-900">{v.code}</td>
                    <td className="px-3 py-2 font-sans text-slate-800">{v.name}</td>
                    {(topsis.rMatrix[i] ?? []).map((val, j) => (
                      <td key={j} className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(val, 6)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "step5" && (
          <div className="overflow-x-auto p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Tahap 5: Matriks Terbobot (Yij = Wj × Rij) &amp; Solusi Ideal (A+, A-)
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 text-left font-bold">Kode</th>
                  <th className="px-3 py-2.5 text-left font-bold">Nama Vendor</th>
                  {sortedCriteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-mono font-bold">
                      Y_{c.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {filteredVendors.map((v, i) => (
                  <tr key={v.code}>
                    <td className="px-3 py-2 font-bold text-slate-900">{v.code}</td>
                    <td className="px-3 py-2 font-sans text-slate-800">{v.name}</td>
                    {(topsis.yMatrix[i] ?? []).map((val, j) => (
                      <td key={j} className="px-3 py-2 text-right text-slate-700">
                        {formatNumberId(val, 6)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-emerald-50 font-mono font-bold tabular-nums">
                  <td colSpan={2} className="px-3 py-2.5 font-sans text-emerald-900">
                    Solusi Ideal Positif (A+)
                  </td>
                  {topsis.idealPositive.map((val, j) => (
                    <td key={j} className="px-3 py-2.5 text-right text-emerald-800">
                      {formatNumberId(val, 6)}
                    </td>
                  ))}
                </tr>
                <tr className="border-t border-slate-200 bg-rose-50 font-mono font-bold tabular-nums">
                  <td colSpan={2} className="px-3 py-2.5 font-sans text-rose-900">
                    Solusi Ideal Negatif (A-)
                  </td>
                  {topsis.idealNegative.map((val, j) => (
                    <td key={j} className="px-3 py-2.5 text-right text-rose-800">
                      {formatNumberId(val, 6)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {activeTab === "step6" && (
          <div className="overflow-x-auto p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Tahap 6: Jarak Solusi Ideal (D+, D-), Nilai Preferensi (Vi), &amp; Peringkat Akhir
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-teal-700">
                <Info className="h-3.5 w-3.5" />
                Klik baris vendor mana pun untuk inspeksi rumus D+, D-, Vi
              </span>
            </div>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-3 py-2.5 text-center font-bold">Rank</th>
                  <th className="px-3 py-2.5 text-left font-bold">Kode</th>
                  <th className="px-3 py-2.5 text-left font-bold">Nama Supplier</th>
                  <th className="px-3 py-2.5 text-center font-bold">Tipe</th>
                  <th className="px-3 py-2.5 text-right font-bold">D+</th>
                  <th className="px-3 py-2.5 text-right font-bold">D-</th>
                  <th className="px-3 py-2.5 text-right font-bold text-teal-800">
                    Nilai Preferensi (Vi)
                  </th>
                  <th className="px-3 py-2.5 text-center font-bold">Rank SAW</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topsis.rankings.map((item) => {
                  const s = saw.byVendorCode[item.code];
                  return (
                    <tr
                      key={item.code}
                      onClick={() => setSelectedVendor(item)}
                      className="cursor-pointer transition-colors hover:bg-teal-50/50"
                    >
                      <td className="px-3 py-2.5 text-center font-mono font-bold text-teal-700 tabular-nums">
                        #{item.rank}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {item.code}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{item.name}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            item.dataType === "ACTUAL"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.dataType === "ACTUAL" ? "Aktual" : "Simulasi"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                        {formatNumberId(item.dPlus, 6)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                        {formatNumberId(item.dMinus, 6)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatNumberId(item.score, 6)}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono text-slate-600 tabular-nums">
                        #{s?.rank ?? "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Formula Drawer */}
      {selectedVendor && selectedVendorIndex >= 0 && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <Calculator className="h-5 w-5 text-teal-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Inspeksi Rumus — {selectedVendor.code} ({selectedVendor.name})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rank #{selectedVendor.rank} • Skor Vi ={" "}
                    <span className="font-mono font-bold text-teal-700">
                      {formatNumberId(selectedVendor.score, 6)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVendor(null)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="font-bold text-slate-900">
                  1. Substitusi Nilai Preferensi Akhir (Vi)
                </div>
                <div className="mt-2 font-mono text-slate-800 tabular-nums">
                  Vi = D- / (D+ + D-)
                </div>
                <div className="mt-1 font-mono text-teal-800 tabular-nums">
                  Vi = {formatNumberId(selectedVendor.dMinus, 6)} / (
                  {formatNumberId(selectedVendor.dPlus, 6)} +{" "}
                  {formatNumberId(selectedVendor.dMinus, 6)}) ={" "}
                  <strong>{formatNumberId(selectedVendor.score, 6)}</strong>
                </div>
              </div>

              <div>
                <div className="mb-2 font-bold text-slate-900">
                  2. Rincian Jarak Kuadrat per Kriteria terhadap A+ &amp; A-
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="px-2.5 py-2 text-left">Kriteria</th>
                        <th className="px-2.5 py-2 text-right">Xij</th>
                        <th className="px-2.5 py-2 text-right">Yij</th>
                        <th className="px-2.5 py-2 text-right">(Yij - A+)²</th>
                        <th className="px-2.5 py-2 text-right">(Yij - A-)²</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {sortedCriteria.map((c, j) => {
                        const xVal = topsis.rawMatrix[selectedVendorIndex]?.[j] ?? 0;
                        const yVal = topsis.yMatrix[selectedVendorIndex]?.[j] ?? 0;
                        const aPlus = topsis.idealPositive[j] ?? 0;
                        const aNeg = topsis.idealNegative[j] ?? 0;
                        const sqPlus = (yVal - aPlus) ** 2;
                        const sqNeg = (yVal - aNeg) ** 2;
                        return (
                          <tr key={c.code}>
                            <td className="px-2.5 py-2 font-sans font-semibold text-slate-800">
                              {c.code}
                            </td>
                            <td className="px-2.5 py-2 text-right">{xVal}</td>
                            <td className="px-2.5 py-2 text-right">{formatNumberId(yVal, 6)}</td>
                            <td className="px-2.5 py-2 text-right text-rose-700">
                              {formatNumberId(sqPlus, 6)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-emerald-700">
                              {formatNumberId(sqNeg, 6)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                  <div className="text-[11px] font-semibold text-rose-800">
                    D+ = √Σ(Yij - A+)²
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-rose-900 tabular-nums">
                    {formatNumberId(selectedVendor.dPlus, 6)}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="text-[11px] font-semibold text-emerald-800">
                    D- = √Σ(Yij - A-)²
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-900 tabular-nums">
                    {formatNumberId(selectedVendor.dMinus, 6)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
