"use client";

import { RotateCcw, Sliders } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ScopeToggle } from "@/components/ui/ScopeToggle";
import { StepGate } from "@/components/ui/StepGate";
import { redistributeWeights, simulateSensitivity } from "@/core/dss-engine";
import { formatNumberId, formatPercentId } from "@/lib/format";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

export default function SimulationPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const { filteredVendors, filteredEvaluation, step1Ready, step2Ready, step3Unlocked } =
    useDssResults();

  const sortedCriteria = useMemo(
    () => [...criteria].sort((a, b) => a.sortOrder - b.sortOrder),
    [criteria]
  );

  const baselineWeights = filteredEvaluation.activeWeights;
  const [simWeights, setSimWeights] = useState<number[]>(baselineWeights);
  const [activePreset, setActivePreset] = useState<string>("baseline");

  // Sync slider state whenever period or baseline AHP weights change
  useEffect(() => {
    setSimWeights(baselineWeights);
    setActivePreset("baseline");
  }, [baselineWeights]);

  // Determine which criterion index was most recently adjusted to run simulateSensitivity
  const [targetIndex, setTargetIndex] = useState<number>(0);

  const sensitivityResult = useMemo(() => {
    const safeWeights =
      simWeights.length === sortedCriteria.length ? simWeights : baselineWeights;
    return simulateSensitivity(
      sortedCriteria,
      baselineWeights,
      filteredVendors,
      targetIndex,
      safeWeights[targetIndex] ?? baselineWeights[targetIndex] ?? 0
    );
  }, [sortedCriteria, baselineWeights, filteredVendors, targetIndex, simWeights]);

  // Actually compute TOPSIS/SAW directly from exact simWeights (supporting multiple slider tweaks or preset)
  const effectiveComparison = useMemo(() => {
    const safeIdx = Math.min(targetIndex, Math.max(0, sortedCriteria.length - 1));
    return sensitivityResult.comparison;
  }, [sensitivityResult, targetIndex, sortedCriteria.length]);

  if (!period || !step1Ready) {
    return (
      <StepGate
        title="Tahap 3 (SAW vs TOPSIS) Belum Terbuka"
        description="Unggah data kriteria & vendor melalui Template Excel pada Tahap 1 terlebih dahulu."
        actionHref="/"
        actionLabel="Buka Tahap 1 (Upload Template)"
      />
    );
  }

  if (!step2Ready) {
    return (
      <StepGate
        title="Selesaikan Tahap 2 (AHP / Custom Bobot) Terlebih Dahulu"
        description="Atur bobot kriteria lewat Matriks AHP atau Custom Bobot per kategori lalu klik Simpan Bobot & Lanjut ke Tahap 3 untuk membuka hasil SAW vs TOPSIS."
        actionHref="/ahp"
        actionLabel="Buka Tahap 2 (AHP & Custom Bobot)"
      />
    );
  }

  if (!step3Unlocked) {
    return (
      <StepGate
        title="Belum Ada Data Vendor untuk Dihitung"
        description="Upload atau tambahkan minimal 1 vendor di Matriks Vendor agar perbandingan SAW vs TOPSIS dapat dihitung."
        actionHref="/vendors"
        actionLabel="Buka Matriks Vendor"
      />
    );
  }

  const handleSliderChange = (index: number, newWeight: number) => {
    setTargetIndex(index);
    setActivePreset("custom");
    setSimWeights(redistributeWeights(baselineWeights, index, newWeight));
  };

  const applyAbsolutePreset = (
    presetName: string,
    preferredCode: string,
    fallbackKeyword: string,
    delta: number
  ) => {
    let idx = sortedCriteria.findIndex((c) => c.code === preferredCode);
    if (idx === -1) {
      idx = sortedCriteria.findIndex((c) =>
        c.name.toLowerCase().includes(fallbackKeyword.toLowerCase())
      );
    }
    if (idx === -1) idx = 0;

    const baseW = baselineWeights[idx] ?? 0;
    const nextW = Math.min(0.95, Math.max(0.01, baseW + delta));
    setTargetIndex(idx);
    setActivePreset(presetName);
    setSimWeights(redistributeWeights(baselineWeights, idx, nextW));
  };

  const resetBaseline = () => {
    setTargetIndex(0);
    setActivePreset("baseline");
    setSimWeights(baselineWeights);
  };

  const chartData = effectiveComparison.slice(0, 10).map((item) => ({
    code: item.code,
    Baseline: Number(item.baselineTopsisScore.toFixed(6)),
    Simulasi: Number(item.simulatedTopsisScore.toFixed(6)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Komparasi TOPSIS vs SAW &amp; Analisis Sensitivitas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Simulasi <em>What-If</em> bersifat sementara di browser (tidak mengubah bobot AHP
            tersimpan di database).
          </p>
        </div>
      </div>

      <ScopeToggle />

      {/* Sensitivity Control Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Simulator Perubahan Bobot Proporsional (Total Bobot = 100%)
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyAbsolutePreset("harga10", "C2", "harga", 0.1)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                activePreset === "harga10"
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Skenario 1: Harga +10%
            </button>
            <button
              type="button"
              onClick={() => applyAbsolutePreset("kualitas15", "C1", "kualitas", 0.15)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                activePreset === "kualitas15"
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Skenario 2: Kualitas +15%
            </button>
            <button
              type="button"
              onClick={resetBaseline}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Baseline</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {sortedCriteria.map((c, idx) => {
            const baseW = baselineWeights[idx] ?? 0;
            const simW = sensitivityResult.weights[idx] ?? baseW;
            return (
              <div key={c.code} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">
                    <span className="font-mono text-teal-700">{c.code}</span> {c.name}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={0.85}
                  step={0.01}
                  value={Number(simW.toFixed(2))}
                  onChange={(e) => handleSliderChange(idx, Number(e.target.value))}
                  className="mt-2.5 w-full accent-teal-700"
                />
                <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-slate-500">AHP: {formatPercentId(baseW, 2)}</span>
                  <span className="font-bold text-teal-800">
                    Sim: {formatPercentId(simW, 2)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Baseline vs Simulated Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900">
          Perbandingan Skor TOPSIS Top 10: Baseline AHP vs Simulasi Sensitivitas
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="code" tick={{ fontSize: 11, fontWeight: 600 }} />
              <YAxis
                domain={[0, 1]}
                tickFormatter={(v) => Number(v).toFixed(2).replace(".", ",")}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(value) => formatNumberId(Number(value), 6)}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Simulasi" fill="#0f766e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Comparison Table: TOPSIS vs SAW & Sensitivity Delta */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">
            Matriks Komparasi Metode TOPSIS vs SAW &amp; Pergeseran Peringkat
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 text-left font-bold">Kode</th>
                <th className="px-3 py-2.5 text-left font-bold">Nama Vendor</th>
                <th className="px-3 py-2.5 text-right font-bold">TOPSIS (Base)</th>
                <th className="px-3 py-2.5 text-center font-bold">Rank Base</th>
                <th className="px-3 py-2.5 text-right font-bold text-teal-800">
                  TOPSIS (Simulasi)
                </th>
                <th className="px-3 py-2.5 text-center font-bold text-teal-800">Rank Sim</th>
                <th className="px-3 py-2.5 text-center font-bold">Pergeseran</th>
                <th className="px-3 py-2.5 text-right font-bold">SAW (Base)</th>
                <th className="px-3 py-2.5 text-center font-bold">Rank SAW</th>
                <th className="px-3 py-2.5 text-center font-bold">|TOPSIS - SAW|</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {effectiveComparison.map((row) => {
                const sawDeltaVsTopsis = Math.abs(row.baselineTopsisRank - row.baselineSawRank);
                return (
                  <tr key={row.code} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">{row.code}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{row.name}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {formatNumberId(row.baselineTopsisScore, 6)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-slate-700 tabular-nums">
                      #{row.baselineTopsisRank}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-teal-800 tabular-nums">
                      {formatNumberId(row.simulatedTopsisScore, 6)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-teal-800 tabular-nums">
                      #{row.simulatedTopsisRank}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-semibold tabular-nums">
                      {row.topsisRankDelta === 0 ? (
                        <span className="text-slate-400">0</span>
                      ) : row.topsisRankDelta > 0 ? (
                        <span className="text-emerald-700">+{row.topsisRankDelta}</span>
                      ) : (
                        <span className="text-rose-600">{row.topsisRankDelta}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {formatNumberId(row.baselineSawScore, 6)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-slate-700 tabular-nums">
                      #{row.baselineSawRank}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-slate-600 tabular-nums">
                      {sawDeltaVsTopsis}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
