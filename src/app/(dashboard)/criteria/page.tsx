"use client";

import { Lock, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { StepGate } from "@/components/ui/StepGate";
import { formatNumberId, formatPercentId } from "@/lib/format";
import { useDssResults, useDssStore } from "@/stores/useDssStore";

export default function CriteriaPage() {
  const period = useDssStore((s) => s.period);
  const criteria = useDssStore((s) => s.criteria);
  const addCriterion = useDssStore((s) => s.addCriterion);
  const updateCriterion = useDssStore((s) => s.updateCriterion);
  const deleteCriterion = useDssStore((s) => s.deleteCriterion);
  const { allEvaluation } = useDssResults();

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  if (!period || criteria.length === 0) {
    return (
      <StepGate
        title="Belum Ada Data Kriteria"
        description="Unggah daftar kriteria terlebih dahulu melalui Template Excel resmi di Tahap 1."
        actionHref="/"
        actionLabel="Buka Tahap 1 (Upload Template)"
      />
    );
  }

  const isLocked = period.status === "LOCKED";
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const name = newName.trim();
    if (!code || !name) {
      setFormError("Kode dan nama kriteria wajib diisi.");
      return;
    }
    if (criteria.some((c) => c.code === code)) {
      setFormError(`Kode kriteria '${code}' sudah ada.`);
      return;
    }
    if (criteria.length >= 15) {
      setFormError("Maksimal 15 kriteria didukung oleh tabel Saaty Random Index.");
      return;
    }
    addCriterion({
      code,
      name,
      attributeType: "BENEFIT",
      scaleRubric: {
        "1": "Sangat kurang",
        "2": "Kurang",
        "3": "Cukup / Standar",
        "4": "Baik",
        "5": "Sangat baik / Optimal",
      },
    });
    setNewCode("");
    setNewName("");
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Master Kriteria &amp; Rubrik Skala 1–5
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Seluruh kriteria menggunakan atribut <strong>BENEFIT</strong> (skor 5 = performa terbaik).
          </p>
        </div>
        {isLocked && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            Mode Baca-Saja (Periode LOCKED)
          </div>
        )}
      </div>

      {/* Add Criterion Form (DRAFT only) */}
      {!isLocked && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="mb-3 text-sm font-bold text-slate-900">
            Tambah Kriteria Baru ({criteria.length}/15)
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">Kode</label>
              <input
                type="text"
                placeholder="C8"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Kriteria
              </label>
              <input
                type="text"
                placeholder="Misal: Sertifikasi ISO & Kepatuhan K3"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={criteria.length >= 15}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 active:scale-[0.98] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Kriteria</span>
              </button>
            </div>
          </div>
          {formError && <p className="mt-2 text-xs font-medium text-rose-600">{formError}</p>}
        </form>
      )}

      {/* Criteria Cards / List */}
      <div className="space-y-4">
        {sortedCriteria.map((c, idx) => {
          const weight = allEvaluation.activeWeights[idx] ?? 0;
          return (
            <div
              key={c.code}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-sm font-bold text-white">
                    {c.code}
                  </span>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={c.name}
                    onChange={(e) => updateCriterion(c.code, { name: e.target.value })}
                    className="min-w-[240px] rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-bold text-slate-900 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none disabled:hover:border-transparent"
                  />
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    BENEFIT
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">
                      Bobot AHP Aktif
                    </div>
                    <div className="font-mono text-sm font-bold text-teal-700 tabular-nums">
                      {formatNumberId(weight, 6)} ({formatPercentId(weight, 2)})
                    </div>
                  </div>
                  {!isLocked && criteria.length > 2 && (
                    <button
                      type="button"
                      onClick={() => deleteCriterion(c.code)}
                      title="Hapus kriteria"
                      className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scale Rubric 1-5 */}
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
                {["1", "2", "3", "4", "5"].map((scale) => (
                  <div key={scale} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
                    <label className="mb-1 block font-mono text-xs font-bold text-slate-700">
                      Skor {scale}
                    </label>
                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={c.scaleRubric[scale] || ""}
                      onChange={(e) =>
                        updateCriterion(c.code, {
                          scaleRubric: { ...c.scaleRubric, [scale]: e.target.value },
                        })
                      }
                      className="w-full resize-none rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
