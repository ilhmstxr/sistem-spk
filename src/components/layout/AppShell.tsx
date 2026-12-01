"use client";

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  GitCompareArrows,
  Layers,
  Lock,
  Menu,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { formatNumberId } from "@/lib/format";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard Eksekutif", icon: BarChart3 },
  { href: "/criteria", label: "Master Kriteria", icon: Layers },
  { href: "/ahp", label: "Pembobotan AHP", icon: SlidersHorizontal },
  { href: "/vendors", label: "Matriks & Import", icon: FileSpreadsheet },
  { href: "/calculation", label: "Audit Perhitungan", icon: Calculator },
  { href: "/simulation", label: "TOPSIS vs SAW", icon: GitCompareArrows },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    periods,
    activePeriodId,
    period,
    isDirty,
    isLoading,
    isSaving,
    error,
    bootstrapPayloadBytes,
    initialize,
    selectPeriod,
    createPeriod,
    updateDraftPeriod,
    deleteDraftPeriod,
    syncToDatabase,
    lockPeriod,
    clearError,
  } = useDssStore();

  const { allEvaluation, computeTimeMs } = useDssResults();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [periodModalMode, setPeriodModalMode] = useState<"create" | "clone" | "edit">("create");
  const [formCode, setFormCode] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const isLocked = period?.status === "LOCKED";
  const isConsistent = allEvaluation.ahp.isConsistent;

  const openCreateModal = (mode: "create" | "clone" | "edit") => {
    setPeriodModalMode(mode);
    if (mode === "edit" && period) {
      setFormCode(period.code);
      setFormTitle(period.title);
      setFormDesc(period.description || "");
    } else if (mode === "clone" && period) {
      setFormCode(`${period.code}-REV1`);
      setFormTitle(`${period.title} (Revisi)`);
      setFormDesc(period.description || "");
    } else {
      setFormCode("SPK-2027-Q1");
      setFormTitle("Evaluasi Supplier Bahan Baku PT. Neostarindo");
      setFormDesc("");
    }
    setPeriodModalOpen(true);
  };

  const handlePeriodFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (periodModalMode === "edit" && period) {
      const ok = await updateDraftPeriod(period.id, {
        title: formTitle.trim(),
        description: formDesc.trim() || null,
      });
      if (ok) {
        setPeriodModalOpen(false);
        setToastMsg("Metadata periode diperbarui.");
      }
      return;
    }

    const newId = await createPeriod({
      code: formCode.trim().toUpperCase(),
      title: formTitle.trim(),
      description: formDesc.trim() || null,
      cloneFromPeriodId: periodModalMode === "clone" && period ? period.id : undefined,
    });
    if (newId) {
      setPeriodModalOpen(false);
      setToastMsg(
        periodModalMode === "clone"
          ? "Periode berhasil diduplikasi sebagai DRAFT baru."
          : "Periode baru berhasil dibuat."
      );
    }
  };

  const handleSave = async () => {
    const ok = await syncToDatabase("Procurement Staff");
    if (ok) {
      setToastMsg("Semua perubahan berhasil disimpan ke MySQL.");
    }
  };

  const handleConfirmLock = async () => {
    const res = await lockPeriod("Kepala Bagian Supply Chain");
    setLockConfirmOpen(false);
    if (res.ok) {
      setToastMsg("Periode resmi dikunci (LOCKED permanen).");
    }
  };

  const handleConfirmDelete = async () => {
    if (!period) return;
    const ok = await deleteDraftPeriod(period.id);
    setDeleteConfirmOpen(false);
    if (ok) {
      setToastMsg("Periode DRAFT telah dihapus.");
    }
  };

  return (
    <div className="flex min-h-[100dvh] bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 font-mono text-sm font-bold text-white">
            NV
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">NeoVendor DSS</div>
            <div className="text-[11px] font-medium text-slate-500">PT. Neostarindo SPK</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-teal-700" : "text-slate-400"}`} strokeWidth={1.75} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4">
            <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Webservice Eksternal
            </div>
            <a
              href="/api/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 text-teal-700" strokeWidth={1.75} />
                <span>API Docs (Scalar)</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
          </div>
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="flex items-center justify-between">
            <span>Engine Browser</span>
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {computeTimeMs.toString().replace(".", ",")} ms
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span>Bootstrap Payload</span>
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {(bootstrapPayloadBytes / 1024).toFixed(1).replace(".", ",")} KB
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">NeoVendor DSS</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-teal-50 text-teal-800"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <a
                href="/api/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700"
              >
                <span>API Docs (Scalar)</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Period Selector */}
            <div className="relative">
              <select
                value={activePeriodId || ""}
                onChange={(e) => selectPeriod(e.target.value)}
                disabled={isLoading || periods.length === 0}
                className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-8 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none sm:text-sm"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.status}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            </div>

            {period && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  isLocked
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="h-3 w-3" />
                    LOCKED (FINAL)
                  </>
                ) : (
                  "DRAFT"
                )}
              </span>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openCreateModal("create")}
                title="Buat periode baru"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Baru</span>
              </button>
              {period && (
                <button
                  type="button"
                  onClick={() => openCreateModal("clone")}
                  title="Duplikat / Clone periode aktif"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Clone</span>
                </button>
              )}
              {period && !isLocked && (
                <>
                  <button
                    type="button"
                    onClick={() => openCreateModal("edit")}
                    title="Edit judul/deskripsi periode DRAFT"
                    className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {periods.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmOpen(true)}
                      title="Hapus periode DRAFT"
                      className="rounded-md border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Unsaved Changes + Save + Lock Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && !isLocked && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Perubahan Belum Disimpan
              </span>
            )}

            {!isLocked && period && (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving || !isDirty}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] sm:text-sm ${
                    isDirty
                      ? "bg-teal-700 text-white hover:bg-teal-800"
                      : "border border-slate-200 bg-white text-slate-400 cursor-not-allowed"
                  }`}
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{isSaving ? "Menyimpan..." : "Simpan ke Database"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLockConfirmOpen(true)}
                  disabled={isSaving || !isConsistent}
                  title={
                    !isConsistent
                      ? "Tidak dapat dikunci karena CR > 0,10"
                      : "Kunci periode secara permanen"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] sm:text-sm ${
                    isConsistent
                      ? "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                      : "border-rose-200 bg-rose-50 text-rose-400 cursor-not-allowed"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kunci Periode</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Global Error / Toast Banner */}
        {error && (
          <div className="mx-4 mt-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 sm:mx-6">
            <span>{error}</span>
            <button type="button" onClick={clearError} className="text-rose-600 hover:text-rose-900">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Active Period Context Bar */}
        {period && !isLoading && (
          <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-2 text-xs text-slate-600 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-700">{period.title}</span>
              <span className="flex items-center gap-1.5 font-mono tabular-nums">
                <Database className="h-3.5 w-3.5 text-slate-400" />
                CR AHP:{" "}
                <strong className={isConsistent ? "text-emerald-700" : "text-rose-600"}>
                  {formatNumberId(allEvaluation.ahp.cr, 6)}
                </strong>
                <span>({isConsistent ? "KONSISTEN" : "TIDAK KONSISTEN"})</span>
              </span>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
                ))}
              </div>
              <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Create / Clone / Edit Period Modal */}
      {periodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {periodModalMode === "create"
                  ? "Buat Periode SPK Baru"
                  : periodModalMode === "clone"
                  ? "Duplikat (Clone) Periode"
                  : "Edit Metadata Periode"}
              </h2>
              <button
                type="button"
                onClick={() => setPeriodModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handlePeriodFormSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kode Periode
                </label>
                <input
                  type="text"
                  required
                  disabled={periodModalMode === "edit"}
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Judul Evaluasi
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Deskripsi (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPeriodModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  {isSaving ? "Memproses..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permanent Lock Confirm Modal */}
      {lockConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center gap-2 text-slate-900">
              <Lock className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold">Kunci Periode Secara Permanen?</h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Setelah status diubah menjadi <strong>LOCKED</strong>, seluruh kriteria, matriks AHP,
              dan skor vendor pada periode <strong>{period?.code}</strong> bersifat permanen dan
              tidak dapat dibuka atau diedit lagi. Untuk revisi di masa depan, Anda dapat
              menggunakan tombol <strong>Clone</strong>.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockConfirmOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmLock}
                disabled={isSaving}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Ya, Kunci Permanen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Draft Confirm Modal */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Hapus Periode DRAFT?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Periode <strong>{period?.code}</strong> beserta seluruh vendor dan matriks di
              dalamnya akan dihapus permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isSaving}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Hapus Periode
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
