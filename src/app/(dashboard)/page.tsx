"use client";

import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  ShieldAlert,
  TrendingUp,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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
import {
  downloadMasterWorkbookTemplate,
  parseMasterWorkbookFile,
  type ParsedMasterWorkbookResult,
} from "@/lib/excel-client";
import { formatNumberId, formatPercentId } from "@/lib/format";
import { exportExecutivePdfReport } from "@/lib/pdf-report-client";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

const RADAR_COLORS = ["#0f766e", "#0284c7", "#d97706"];

export default function HomeWorkflowPage() {
  const router = useRouter();
  const period = useDssStore((s) => s.period);
  const periods = useDssStore((s) => s.periods);
  const criteria = useDssStore((s) => s.criteria);
  const vendors = useDssStore((s) => s.vendors);
  const weightMode = useDssStore((s) => s.weightMode);
  const vendorFilter = useDssStore((s) => s.vendorFilter);
  const isSaving = useDssStore((s) => s.isSaving);
  const uploadMasterDataset = useDssStore((s) => s.uploadMasterDataset);

  const { allEvaluation, filteredEvaluation, step1Ready, step3Unlocked } = useDssResults();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedUpload, setParsedUpload] = useState<ParsedMasterWorkbookResult | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [periodCode, setPeriodCode] = useState(
    `SPK-${new Date().getFullYear()}-0${periods.length + 1}`
  );
  const [periodTitle, setPeriodTitle] = useState(
    "Evaluasi & Pemilihan Supplier PT. Neostarindo"
  );
  const [showReupload, setShowReupload] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const result = await parseMasterWorkbookFile(file);
    setParsedUpload(result);
    e.target.value = "";
  };

  const handleCommitUpload = async () => {
    if (!parsedUpload || parsedUpload.criteria.length < 2) return;
    const useActive = Boolean(period && period.status === "DRAFT" && !showReupload);
    const ok = await uploadMasterDataset({
      code: periodCode || `SPK-${Date.now()}`,
      title: periodTitle || "Evaluasi Supplier SPK",
      criteria: parsedUpload.criteria,
      vendors: parsedUpload.vendors,
      useActivePeriod: useActive,
    });
    if (ok) {
      setParsedUpload(null);
      setUploadedFileName(null);
      setShowReupload(false);
      router.push("/ahp");
    }
  };

  // STATE 1: Full Empty OR explicitly uploading a new template
  if (!step1Ready || showReupload) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
              Tahap 1 dari 3 — Persiapan Data
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Upload Data Kriteria &amp; Vendor Sesuai Template
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Aplikasi mulai dalam keadaan kosong. Unduh template Excel resmi, isi daftar kriteria
              dan skor vendor Anda, lalu unggah untuk diproses ke <strong>Tahap 2 (AHP / Custom Bobot)</strong>{" "}
              dan <strong>Tahap 3 (SAW vs TOPSIS)</strong>.
            </p>
          </div>
          {showReupload && (
            <button
              type="button"
              onClick={() => setShowReupload(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Kembali ke Ringkasan
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Card 1: Download Template */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                1. Unduh Template Excel Resmi
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                File <span className="font-mono font-semibold text-slate-700">Template_SPK_NeoVendor.xlsx</span>{" "}
                berisi 3 sheet terstruktur:
              </p>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-800">
                    Kriteria
                  </span>
                  <span>
                    Isi 2–15 kriteria (<span className="font-mono">Kode, Nama Kriteria, Skala 1–5</span>).
                    Semua kriteria bertipe <strong>BENEFIT</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-800">
                    Vendor
                  </span>
                  <span>
                    Isi alternatif vendor (<span className="font-mono">Kode, Nama Vendor, Status Data, PIC</span>)
                    dan kolom skor <span className="font-mono">1–5</span> sesuai kode kriteria.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    Petunjuk
                  </span>
                  <span>Aturan validasi kolom dan panduan pengisian lengkap.</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={downloadMasterWorkbookTemplate}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition-all hover:border-teal-500 hover:bg-teal-50 hover:text-teal-900 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span>Download Template_SPK_NeoVendor.xlsx</span>
            </button>
          </div>

          {/* Card 2: Upload Excel */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
                <Upload className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                2. Upload File Excel (.xlsx)
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Sistem akan memvalidasi struktur kolom kriteria &amp; skor vendor 100% di browser
                sebelum menyimpannya ke database MySQL.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-7 text-center transition-colors hover:border-teal-500 hover:bg-teal-50/40"
              >
                <Upload className="h-6 w-6 text-teal-700" />
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  {uploadedFileName ? uploadedFileName : "Klik untuk pilih file Excel (.xlsx)"}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Mendukung format .xlsx sesuai template resmi aplikasi
                </span>
              </button>
            </div>

            {(!period || showReupload || period.status === "LOCKED") && (
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kode Periode Baru
                  </label>
                  <input
                    type="text"
                    value={periodCode}
                    onChange={(e) => setPeriodCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Judul Evaluasi
                  </label>
                  <input
                    type="text"
                    value={periodTitle}
                    onChange={(e) => setPeriodTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Parsed Upload Preview & Errors */}
        {parsedUpload && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-bold text-slate-900">
              Hasil Validasi File: <span className="font-mono text-teal-700">{uploadedFileName}</span>
            </h3>

            {parsedUpload.errors.length > 0 && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                <div className="mb-1.5 flex items-center gap-1.5 font-bold">
                  <AlertCircle className="h-4 w-4" />
                  <span>Ditemukan {parsedUpload.errors.length} kesalahan format:</span>
                </div>
                <ul className="list-disc space-y-1 pl-5">
                  {parsedUpload.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {parsedUpload.warnings.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {parsedUpload.warnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            )}

            {parsedUpload.errors.length === 0 && parsedUpload.criteria.length >= 2 && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="text-xs font-semibold text-emerald-800">
                      Kriteria Terbaca (Siap Tahap 2)
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">
                      {parsedUpload.criteria.length} Kriteria
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {parsedUpload.criteria.map((c) => (
                        <span
                          key={c.code}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-emerald-200"
                        >
                          {c.code}: {c.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs font-semibold text-slate-600">
                      Data Alternatif Vendor
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                      {parsedUpload.vendors.length} Vendor
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {parsedUpload.vendors.length > 0
                        ? `Terdiri dari ${
                            parsedUpload.vendors.filter((v) => v.dataType === "ACTUAL").length
                          } Aktual & ${
                            parsedUpload.vendors.filter((v) => v.dataType === "SIMULATION").length
                          } Simulasi.`
                        : "Belum ada baris vendor di file; Anda dapat menambah/upload vendor di menu Matriks Vendor."}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleCommitUpload}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-teal-800 active:scale-[0.98] disabled:opacity-50"
                  >
                    <span>
                      {isSaving
                        ? "Menyimpan ke MySQL..."
                        : "Proses Data & Lanjut ke Tahap 2 (AHP / Custom Bobot)"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // STATE 2: Step 1 uploaded, waiting for Step 2 (AHP / Custom Weights) or Vendors
  if (!step3Unlocked && period) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Tahap 1 Selesai — Data Kriteria Terpasang
              </span>
              <h1 className="mt-2 text-xl font-bold text-slate-900">{period.title}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Periode <span className="font-mono font-semibold">{period.code}</span> sudah
                memiliki <strong>{criteria.length} kriteria</strong> dan{" "}
                <strong>{vendors.length} vendor</strong>. Selesaikan langkah berikut untuk membuka
                hasil <strong>SAW vs TOPSIS</strong>:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReupload(true)}
              className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Upload Ulang Template
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
              <div className="text-xs font-bold uppercase text-teal-800">
                Tahap 2 — Pembobotan Kriteria
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Hitung bobot menggunakan Matriks AHP atau atur Custom Bobot per kategori hingga
                total 100%, lalu konfirmasi bobot.
              </p>
              <Link
                href="/ahp"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <span>Buka Tahap 2 (AHP &amp; Custom Bobot)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-bold uppercase text-slate-700">
                Data Alternatif Vendor ({vendors.length})
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {vendors.length > 0
                  ? "Data vendor sudah tersedia dan siap dievaluasi dengan TOPSIS & SAW."
                  : "Belum ada data vendor. Tambahkan atau impor daftar vendor agar Tahap 3 dapat dihitung."}
              </p>
              <Link
                href="/vendors"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <span>Kelola Matriks Vendor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STATE 3: Step 3 Unlocked — Full Executive Dashboard
  if (!period) return null;

  const actualCount = vendors.filter((v) => v.dataType === "ACTUAL").length;
  const simCount = vendors.filter((v) => v.dataType === "SIMULATION").length;
  const topOverall = filteredEvaluation.topsis.rankings[0];
  const topActual = allEvaluation.topsis.rankings.find((r) => r.dataType === "ACTUAL");

  const barData = filteredEvaluation.topsis.rankings.slice(0, 10).map((item) => ({
    code: item.code,
    name: item.name,
    score: Number(item.score.toFixed(6)),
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Dashboard Eksekutif Pemilihan Supplier
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan peringkat akhir menggunakan metode{" "}
            <strong>
              {weightMode === "CUSTOM" ? "Custom Bobot Kategori" : "Hybrid AHP"}–TOPSIS &amp; SAW
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReupload(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Template Baru</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportExecutivePdfReport({
                period,
                criteria,
                allEvaluation,
                filteredEvaluation,
                filterScope: vendorFilter,
              })
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-slate-800 active:scale-[0.98]"
          >
            <FileDown className="h-4 w-4" />
            <span>Export PDF Eksekutif</span>
          </button>
        </div>
      </div>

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
              {weightMode === "CUSTOM" ? "Mode Pembobotan" : "Konsistensi AHP (CR)"}
            </span>
            {weightMode === "CUSTOM" || allEvaluation.ahp.isConsistent ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {weightMode === "CUSTOM"
              ? "CUSTOM"
              : formatNumberId(allEvaluation.ahp.cr, 6)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {weightMode === "CUSTOM"
              ? "Bobot per kategori (Total 100%)"
              : allEvaluation.ahp.isConsistent
              ? "VALID (CR <= 0,10)"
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

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="mb-1 text-sm font-bold text-slate-900">
            Top 10 Vendor — Nilai Preferensi TOPSIS (Vi)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Semakin mendekati 1,000000 semakin dekat dengan solusi ideal positif.
          </p>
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

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="mb-1 text-sm font-bold text-slate-900">
            Profil Kompetensi 3 Vendor Teratas (Skala 1–5)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Perbandingan skor mentah antar kriteria aktif.
          </p>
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

      {/* Bottom Leaderboard + Active Weights */}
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
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Bobot Aktif Kriteria</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              {weightMode === "CUSTOM" ? "Custom" : "AHP"}
            </span>
          </div>
          <div className="space-y-3">
            {sortedCriteria.map((c, idx) => {
              const weight = allEvaluation.activeWeights[idx] ?? 0;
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
