"use client";

import {
  Award,
  CheckCircle2,
  FileDown,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ScopeToggle } from "@/components/ui/ScopeToggle";
import { formatNumberId, formatPercentId } from "@/lib/format";
import { exportExecutivePdfReport } from "@/lib/pdf-report-client";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

const RADAR_COLORS = ["#0f766e", "#0284c7", "#d97706"];

export default function ExecutiveDashboardPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const vendors = useDssStore((s) => s.vendors);
  const vendorFilter = useDssStore((s) => s.vendorFilter);

  const { allEvaluation, filteredEvaluation } = useDssResults();

  if (!period) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Belum ada periode evaluasi. Klik tombol <strong>Baru</strong> di atas untuk memulai.
      </div>
    );
  }

  const actualCount = vendors.filter((v) => v.dataType === "ACTUAL").length;
  const simCount = vendors.filter((v) => v.dataType === "SIMULATION").length;
  const topOverall = filteredEvaluation.topsis.rankings[0];
  const topActual = allEvaluation.topsis.rankings.find((r) => r.dataType === "ACTUAL");

  const barData = filteredEvaluation.topsis.rankings.slice(0, 10).map((item) => ({
    code: item.code,
    name: item.name,
    score: Number(item.score.toFixed(6)),
    dataType: item.dataType,
  }));

  const top3 = filteredEvaluation.topsis.rankings.slice(0, 3);
  const vendorMap = new Map(vendors.map((v) => [v.code, v]));
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);

  const radarData = sortedCriteria.map((c) => {
    const entry: Record<string, string | number> = {
      criterion: c.code,
      fullName: c.name,
    };
    top3.forEach((t, idx) => {
      const v = vendorMap.get(t.code);
      entry[`v${idx}`] = v?.scores[c.code] ?? 0;
    });
    return entry;
  });

  const handleExportPdf = () => {
    exportExecutivePdfReport({
      period,
      criteria,
      allEvaluation,
      filteredEvaluation,
      filterScope: vendorFilter,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Dashboard Eksekutif Pemilihan Supplier
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan peringkat Hybrid AHP–TOPSIS secara real-time di memori browser.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={filteredEvaluation.topsis.rankings.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          <span>Export PDF Eksekutif</span>
        </button>
      </div>

      {/* Scope Toggle */}
      <ScopeToggle />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Alternatif Vendor
            </span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {filteredEvaluation.topsis.rankings.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Basis data: {actualCount} Aktual, {simCount} Simulasi
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Konsistensi AHP (CR)
            </span>
            {allEvaluation.ahp.isConsistent ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              allEvaluation.ahp.isConsistent ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            {formatNumberId(allEvaluation.ahp.cr, 6)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {allEvaluation.ahp.isConsistent
              ? "VALID (Memenuhi CR <= 0,10)"
              : "TIDAK KONSISTEN (CR > 0,10)"}
          </div>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Top #1 Cakupan Aktif
            </span>
            <Award className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 truncate text-base font-bold text-slate-900">
            {topOverall ? `${topOverall.code} — ${topOverall.name}` : "-"}
          </div>
          <div className="mt-1 font-mono text-xs font-semibold text-teal-800 tabular-nums">
            {topOverall ? `Skor Vi: ${formatNumberId(topOverall.score, 6)}` : "-"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Top #1 Vendor Aktual
            </span>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 truncate text-base font-bold text-slate-900">
            {topActual ? `${topActual.code} — ${topActual.name}` : "-"}
          </div>
          <div className="mt-1 font-mono text-xs font-medium text-slate-600 tabular-nums">
            {topActual
              ? `Vi: ${formatNumberId(topActual.score, 6)} (Rank #${topActual.rank} Global)`
              : "-"}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bar Chart Top 10 */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Top 10 Vendor — Nilai Preferensi TOPSIS (Vi)
              </h2>
              <p className="text-xs text-slate-500">
                Semakin mendekati 1,000000 semakin dekat dengan solusi ideal positif.
              </p>
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 1]}
                  tickFormatter={(v) => Number(v).toFixed(2).replace(".", ",")}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  type="category"
                  dataKey="code"
                  width={46}
                  tick={{ fontSize: 11, fontWeight: 600, fill: "#0f172a" }}
                />
                <Tooltip
                  formatter={(value) => [formatNumberId(Number(value), 6), "Skor Vi"]}
                  labelFormatter={(label) => {
                    const found = barData.find((d) => d.code === label);
                    return found ? `${found.code} — ${found.name}` : String(label);
                  }}
                />
                <Bar dataKey="score" fill="#0f766e" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Radar Chart Top 3 */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              Profil Kompetensi 3 Vendor Teratas (Skala 1–5)
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan skor mentah antar kriteria {sortedCriteria[0]?.code}–
              {sortedCriteria[sortedCriteria.length - 1]?.code}.
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis
                  dataKey="criterion"
                  tick={{ fontSize: 11, fontWeight: 600, fill: "#334155" }}
                />
                <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 10 }} />
                {top3.map((t, idx) => (
                  <Radar
                    key={t.code}
                    name={`${t.code} (${t.name.slice(0, 18)})`}
                    dataKey={`v${idx}`}
                    stroke={RADAR_COLORS[idx]}
                    fill={RADAR_COLORS[idx]}
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                ))}
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Top 5 Leaderboard & AHP Weights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Leaderboard Top 5 Supplier Terpilih
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Rank</th>
                  <th className="py-2.5 pr-3">Kode</th>
                  <th className="py-2.5 pr-3">Nama Supplier</th>
                  <th className="py-2.5 pr-3">Tipe</th>
                  <th className="py-2.5 pr-3 text-right">D+</th>
                  <th className="py-2.5 pr-3 text-right">D-</th>
                  <th className="py-2.5 text-right">Skor Vi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvaluation.topsis.rankings.slice(0, 5).map((item) => (
                  <tr key={item.code} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono font-bold text-teal-700 tabular-nums">
                      #{item.rank}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-700">
                      {item.code}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2.5 pr-3">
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
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatNumberId(item.dPlus, 4)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatNumberId(item.dMinus, 4)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatNumberId(item.score, 6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Bobot Prioritas Kriteria (AHP)</h2>
          <div className="space-y-3">
            {sortedCriteria.map((c, idx) => {
              const weight = allEvaluation.ahp.weights[idx] ?? 0;
              return (
                <div key={c.code}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      <span className="font-mono font-semibold text-slate-900">{c.code}</span>{" "}
                      {c.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatPercentId(weight, 2)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-700 transition-all"
                      style={{ width: `${Math.min(100, weight * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
