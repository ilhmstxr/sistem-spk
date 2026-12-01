"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { ScopeToggle } from "@/components/ui/ScopeToggle";
import { StepGate } from "@/components/ui/StepGate";
import type { VendorDataType } from "@/core/dss-engine";
import {
  downloadVendorTemplate,
  parseVendorTemplateFile,
  type ParsedVendorImportResult,
} from "@/lib/excel-client";
import { formatNumberId } from "@/lib/format";
import {
  useDssResults,
  useDssStore,
  type StoreVendor,
} from "@/stores/useDssStore";

interface VendorRow extends StoreVendor {
  liveScore: number;
  liveRank: number;
}

const columnHelper = createColumnHelper<VendorRow>();

export default function VendorsPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const addVendor = useDssStore((s) => s.addVendor);
  const updateVendor = useDssStore((s) => s.updateVendor);
  const deleteVendor = useDssStore((s) => s.deleteVendor);
  const setVendorScore = useDssStore((s) => s.setVendorScore);
  const applyImportedVendors = useDssStore((s) => s.applyImportedVendors);

  const { filteredVendors, filteredEvaluation, step1Ready } = useDssResults();

  const [globalFilter, setGlobalFilter] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<VendorDataType>("ACTUAL");
  const [newPic, setNewPic] = useState("");
  const [newError, setNewError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ParsedVendorImportResult | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");

  const isLocked = period?.status === "LOCKED";
  const sortedCriteria = useMemo(
    () => [...criteria].sort((a, b) => a.sortOrder - b.sortOrder),
    [criteria]
  );

  const tableData: VendorRow[] = useMemo(() => {
    return filteredVendors.map((v) => {
      const rankInfo = filteredEvaluation.topsis.byVendorCode[v.code];
      return {
        ...v,
        liveScore: rankInfo?.score ?? 0,
        liveRank: rankInfo?.rank ?? 0,
      };
    });
  }, [filteredVendors, filteredEvaluation]);

  const columns = useMemo(
    () => [
      columnHelper.accessor("code", {
        header: "Kode",
        cell: (info) => (
          <span className="font-mono text-xs font-bold text-slate-900">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("name", {
        header: "Nama Supplier / Vendor",
        cell: (info) => {
          const row = info.row.original;
          return (
            <input
              type="text"
              disabled={isLocked}
              value={info.getValue()}
              onChange={(e) => updateVendor(row.code, { name: e.target.value })}
              className="w-56 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none disabled:hover:border-transparent"
            />
          );
        },
      }),
      columnHelper.accessor("dataType", {
        header: "Tipe",
        cell: (info) => {
          const row = info.row.original;
          return (
            <select
              disabled={isLocked}
              value={info.getValue()}
              onChange={(e) =>
                updateVendor(row.code, { dataType: e.target.value as VendorDataType })
              }
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold focus:outline-none ${
                info.getValue() === "ACTUAL"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              <option value="ACTUAL">Aktual</option>
              <option value="SIMULATION">Simulasi</option>
            </select>
          );
        },
      }),
      ...sortedCriteria.map((c) =>
        columnHelper.display({
          id: `score_${c.code}`,
          header: () => (
            <div className="text-center" title={c.name}>
              <div className="font-mono text-xs font-bold text-slate-800">{c.code}</div>
              <div className="max-w-[84px] truncate text-[10px] font-normal text-slate-500">
                {c.name}
              </div>
            </div>
          ),
          cell: (info) => {
            const row = info.row.original;
            const currentVal = row.scores[c.code] ?? 3;
            return (
              <div className="flex justify-center">
                <select
                  disabled={isLocked}
                  value={String(Math.round(currentVal))}
                  onChange={(e) =>
                    setVendorScore(row.code, c.code, Number(e.target.value))
                  }
                  title={c.scaleRubric[String(Math.round(currentVal))] || ""}
                  className="w-14 rounded-md border border-slate-200 bg-white py-1 text-center font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            );
          },
        })
      ),
      columnHelper.accessor("liveScore", {
        header: () => <div className="text-right">Live Vi</div>,
        cell: (info) => (
          <div className="text-right font-mono text-xs font-semibold text-slate-800 tabular-nums">
            {formatNumberId(info.getValue(), 4)}
          </div>
        ),
      }),
      columnHelper.accessor("liveRank", {
        header: () => <div className="text-center">Rank</div>,
        cell: (info) => (
          <div className="text-center font-mono text-xs font-bold text-teal-700 tabular-nums">
            #{info.getValue()}
          </div>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "",
        cell: (info) =>
          !isLocked ? (
            <button
              type="button"
              onClick={() => deleteVendor(info.row.original.code)}
              title="Hapus vendor"
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null,
      }),
    ],
    [sortedCriteria, isLocked, updateVendor, setVendorScore, deleteVendor]
  );

  const table = useReactTable({
    data: tableData,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue).toLowerCase();
      return (
        row.original.code.toLowerCase().includes(q) ||
        row.original.name.toLowerCase().includes(q)
      );
    },
  });

  if (!period || !step1Ready) {
    return (
      <StepGate
        title="Upload Kriteria Terlebih Dahulu"
        description="Matriks keputusan vendor membutuhkan daftar kriteria dari Tahap 1. Silakan unduh dan unggah Template Excel resmi terlebih dahulu."
        actionHref="/"
        actionLabel="Kembali ke Tahap 1 (Upload Template)"
      />
    );
  }

  const handleAddVendor = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const name = newName.trim();
    if (!code || !name) {
      setNewError("Kode dan nama vendor wajib diisi.");
      return;
    }
    if (filteredVendors.some((v) => v.code === code) || useDssStore.getState().vendors.some((v) => v.code === code)) {
      setNewError(`Kode vendor '${code}' sudah terdaftar di periode ini.`);
      return;
    }
    const defaultScores: Record<string, number> = {};
    sortedCriteria.forEach((c) => {
      defaultScores[c.code] = 3;
    });
    addVendor({
      code,
      name,
      dataType: newType,
      picInfo: newPic.trim() || null,
      scores: defaultScores,
    });
    setAddOpen(false);
    setNewCode("");
    setNewName("");
    setNewPic("");
    setNewError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseVendorTemplateFile(file, sortedCriteria);
    setImportPreview(parsed);
    e.target.value = "";
  };

  const handleApplyImport = () => {
    if (!importPreview || importPreview.validVendors.length === 0) return;
    applyImportedVendors(importPreview.validVendors, importMode);
    setImportPreview(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Matriks Keputusan Vendor (X) &amp; Import Excel
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ubah skor 1–5 secara langsung atau impor menggunakan template resmi Excel aplikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadVendorTemplate(sortedCriteria)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Template .xlsx</span>
          </button>

          {!isLocked && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 active:scale-[0.98]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Vendor</span>
              </button>
            </>
          )}
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <Lock className="h-3.5 w-3.5" />
              LOCKED
            </span>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <ScopeToggle />

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari kode atau nama vendor..."
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Matrix Table with Sticky Header & First Columns */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header, idx) => (
                    <th
                      key={header.id}
                      className={`px-3 py-3 font-semibold text-slate-600 ${
                        idx === 0
                          ? "sticky left-0 z-30 border-r border-slate-200 bg-slate-50"
                          : ""
                      }`}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-6 py-10 text-center text-sm text-slate-500"
                  >
                    Tidak ada vendor pada filter atau kata kunci ini.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    {row.getVisibleCells().map((cell, idx) => (
                      <td
                        key={cell.id}
                        className={`px-3 py-2 ${
                          idx === 0
                            ? "sticky left-0 z-10 border-r border-slate-200 bg-white"
                            : ""
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Vendor Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Tambah Alternatif Vendor</h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddVendor} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Vendor
                </label>
                <input
                  type="text"
                  required
                  placeholder="A31"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Supplier / Vendor
                </label>
                <input
                  type="text"
                  required
                  placeholder="PT Polimer Jaya Sentosa"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tipe Data
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as VendorDataType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="ACTUAL">ACTUAL (Data Lapangan)</option>
                  <option value="SIMULATION">SIMULATION (Data Simulasi)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  PIC / Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  value={newPic}
                  onChange={(e) => setNewPic(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {newError && <p className="text-xs font-medium text-rose-600">{newError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Tambah
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Import Preview Modal */}
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">Hasil Parsing Template Excel</h2>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {importPreview.errors.length > 0 && (
              <div className="mb-4 max-h-44 overflow-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <div className="mb-1 font-bold">
                  Ditemukan {importPreview.errors.length} error validasi:
                </div>
                <ul className="list-disc space-y-1 pl-4">
                  {importPreview.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {importPreview.validVendors.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm text-slate-700">
                  Berhasil memvalidasi{" "}
                  <strong className="font-mono">{importPreview.validVendors.length}</strong>{" "}
                  vendor dari file template. Pilih metode penerapan:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setImportMode("merge")}
                    className={`rounded-lg border p-3 text-left text-xs ${
                      importMode === "merge"
                        ? "border-teal-600 bg-teal-50 text-teal-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="font-bold">Gabung / Update (Merge)</div>
                    <div className="mt-0.5 text-[11px]">
                      Perbarui kode yang sama dan tambahkan kode baru.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode("replace")}
                    className={`rounded-lg border p-3 text-left text-xs ${
                      importMode === "replace"
                        ? "border-teal-600 bg-teal-50 text-teal-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="font-bold">Timpa Semua (Replace)</div>
                    <div className="mt-0.5 text-[11px]">
                      Ganti seluruh daftar vendor dengan isi file Excel.
                    </div>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
              >
                Tutup
              </button>
              {importPreview.validVendors.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Terapkan ke Store
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
