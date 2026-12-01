"use client";

import { useDssStore, type VendorFilterScope } from "@/stores/useDssStore";

export function ScopeToggle({ showRecalcHint = true }: { showRecalcHint?: boolean }) {
  const vendors = useDssStore((s) => s.vendors);
  const vendorFilter = useDssStore((s) => s.vendorFilter);
  const setVendorFilter = useDssStore((s) => s.setVendorFilter);

  const actualCount = vendors.filter((v) => v.dataType === "ACTUAL").length;
  const simCount = vendors.filter((v) => v.dataType === "SIMULATION").length;

  const options: { key: VendorFilterScope; label: string; count: number }[] = [
    { key: "ALL", label: "Semua Vendor", count: vendors.length },
    { key: "ACTUAL", label: "Aktual", count: actualCount },
    { key: "SIMULATION", label: "Simulasi", count: simCount },
  ];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {options.map((opt) => {
          const active = vendorFilter === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setVendorFilter(opt.key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                active
                  ? "bg-teal-700 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  active ? "bg-teal-800 text-teal-50" : "bg-slate-100 text-slate-600"
                }`}
              >
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>
      {showRecalcHint && vendorFilter !== "ALL" && (
        <span className="text-xs font-medium text-teal-700">
          TOPSIS &amp; SAW dihitung ulang otomatis khusus subset {vendorFilter === "ACTUAL" ? "Aktual" : "Simulasi"}
        </span>
      )}
    </div>
  );
}
