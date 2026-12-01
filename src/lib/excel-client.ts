"use client";

import * as XLSX from "xlsx";
import type { DssEvaluationResult, VendorDataType } from "@/core/dss-engine";
import type { StoreCriterion, StorePeriod, StoreVendor } from "@/stores/useDssStore";

export interface ParsedVendorImportResult {
  validVendors: StoreVendor[];
  errors: string[];
}

const BASE_HEADERS = ["Kode", "Nama Vendor", "Status Data", "PIC / Keterangan"];

/**
 * Generates and downloads a strict Excel import template matching the active period's criteria.
 */
export function downloadVendorTemplate(criteria: StoreCriterion[]) {
  const wb = XLSX.utils.book_new();
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);

  const headers = [
    ...BASE_HEADERS,
    ...sortedCriteria.map((c) => `${c.code} - ${c.name}`),
  ];

  const exampleRows = [
    [
      "A01",
      "PT Contoh Supplier Jaya",
      "ACTUAL",
      "Data Lapangan PT. Neostarindo",
      ...sortedCriteria.map(() => 4),
    ],
    [
      "A02",
      "CV Contoh Simulasi",
      "SIMULATION",
      "Simulasi Kuartil",
      ...sortedCriteria.map(() => 3),
    ],
  ];

  const wsData = [headers, ...exampleRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws["!cols"] = [
    { wch: 10 },
    { wch: 32 },
    { wch: 14 },
    { wch: 28 },
    ...sortedCriteria.map(() => ({ wch: 24 })),
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Template_Vendor");

  // Sheet 2: Petunjuk Pengisian
  const guideRows = [
    ["PANDUAN PENGISIAN TEMPLATE IMPORT VENDOR NEOVENDOR DSS"],
    [""],
    ["Kolom", "Aturan Validasi"],
    ["Kode", "Wajib diisi, unik per periode (contoh: A01, A02, V-01)."],
    ["Nama Vendor", "Wajib diisi, nama lengkap perusahaan atau perorangan."],
    ["Status Data", "Isi tepat dengan ACTUAL atau SIMULATION."],
    ["PIC / Keterangan", "Opsional, keterangan sumber data atau nama PIC."],
    ...sortedCriteria.map((c) => [
      `${c.code} - ${c.name}`,
      "Wajib angka antara 1 sampai 5 (Skala Penilaian Benefit).",
    ]),
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide["!cols"] = [{ wch: 28 }, { wch: 65 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Petunjuk");

  XLSX.writeFile(wb, "Template_Import_Vendor_NeoVendor.xlsx");
}

/**
 * Strictly parses an uploaded .xlsx file matching the downloadable template format.
 */
export async function parseVendorTemplateFile(
  file: File,
  criteria: StoreCriterion[]
): Promise<ParsedVendorImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });

  const sheetName = wb.SheetNames.includes("Template_Vendor")
    ? "Template_Vendor"
    : wb.SheetNames[0];

  if (!sheetName) {
    return { validVendors: [], errors: ["File Excel tidak memiliki worksheet."] };
  }

  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });

  if (rows.length < 2) {
    return {
      validVendors: [],
      errors: ["File Excel kosong atau hanya berisi header tanpa baris vendor."],
    };
  }

  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  const headerRow = rows[0].map((cell) => String(cell ?? "").trim());
  const errors: string[] = [];

  // Validate required base headers
  for (let i = 0; i < BASE_HEADERS.length; i++) {
    if (headerRow[i]?.toLowerCase() !== BASE_HEADERS[i].toLowerCase()) {
      errors.push(
        `Kolom ke-${i + 1} harus bernama "${BASE_HEADERS[i]}" (ditemukan "${headerRow[i] || "-"}"). Gunakan template resmi aplikasi.`
      );
    }
  }

  // Validate criteria headers by code prefix (e.g., "C1")
  const critColumnMap: { code: string; colIndex: number }[] = [];
  for (const c of sortedCriteria) {
    const idx = headerRow.findIndex(
      (h) =>
        h.toUpperCase() === c.code.toUpperCase() ||
        h.toUpperCase().startsWith(`${c.code.toUpperCase()} `) ||
        h.toUpperCase().startsWith(`${c.code.toUpperCase()}-`)
    );
    if (idx === -1) {
      errors.push(`Kolom kriteria "${c.code} - ${c.name}" tidak ditemukan di baris header.`);
    } else {
      critColumnMap.push({ code: c.code, colIndex: idx });
    }
  }

  if (errors.length > 0) {
    return { validVendors: [], errors };
  }

  const validVendors: StoreVendor[] = [];
  const seenCodes = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) {
      continue;
    }

    const rowNum = r + 1;
    const code = String(row[0] ?? "").trim().toUpperCase();
    const name = String(row[1] ?? "").trim();
    const rawType = String(row[2] ?? "").trim().toUpperCase();
    const picInfo = String(row[3] ?? "").trim() || null;

    if (!code) {
      errors.push(`Baris ${rowNum}: Kode vendor wajib diisi.`);
      continue;
    }
    if (seenCodes.has(code)) {
      errors.push(`Baris ${rowNum}: Kode vendor "${code}" duplikat di dalam file.`);
      continue;
    }
    seenCodes.add(code);

    if (!name) {
      errors.push(`Baris ${rowNum} (${code}): Nama vendor wajib diisi.`);
      continue;
    }

    let dataType: VendorDataType = "ACTUAL";
    if (rawType === "ACTUAL" || rawType === "AKTUAL") {
      dataType = "ACTUAL";
    } else if (rawType === "SIMULATION" || rawType === "SIMULASI") {
      dataType = "SIMULATION";
    } else {
      errors.push(
        `Baris ${rowNum} (${code}): Status Data "${rawType}" tidak valid. Harus ACTUAL atau SIMULATION.`
      );
      continue;
    }

    const scores: Record<string, number> = {};
    let rowHasScoreError = false;
    for (const cm of critColumnMap) {
      const rawCell = row[cm.colIndex];
      const normalizedStr = String(rawCell ?? "").trim().replace(",", ".");
      const numVal = Number(normalizedStr);
      if (!Number.isFinite(numVal) || numVal < 1 || numVal > 5) {
        errors.push(
          `Baris ${rowNum} (${code}), kriteria ${cm.code}: Skor "${rawCell}" harus angka antara 1 sampai 5.`
        );
        rowHasScoreError = true;
      } else {
        scores[cm.code] = Number(numVal.toFixed(4));
      }
    }

    if (!rowHasScoreError) {
      validVendors.push({ code, name, dataType, picInfo, scores });
    }
  }

  return { validVendors, errors };
}

/**
 * Exports full multi-sheet Excel audit workbook client-side (Ringkasan, AHP, X, R, Y, TOPSIS vs SAW).
 */
export function exportAuditExcel(
  period: StorePeriod,
  criteria: StoreCriterion[],
  vendors: StoreVendor[],
  evaluation: DssEvaluationResult
) {
  const wb = XLSX.utils.book_new();
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);

  // Sheet 1: Ringkasan & AHP
  const summaryRows: unknown[][] = [
    ["LAPORAN AUDIT PERHITUNGAN SPK HYBRID AHP-TOPSIS — PT. NEOSTARINDO"],
    ["Kode Periode", period.code],
    ["Judul Periode", period.title],
    ["Status Periode", period.status],
    ["Waktu Ekspor", new Date().toLocaleString("id-ID")],
    [],
    ["RINGKASAN UJI KONSISTENSI AHP"],
    ["Jumlah Kriteria (n)", evaluation.ahp.criteriaCount],
    ["Lambda Max", evaluation.ahp.lambdaMax],
    ["Consistency Index (CI)", evaluation.ahp.ci],
    ["Random Index (RI)", evaluation.ahp.ri],
    ["Consistency Ratio (CR)", evaluation.ahp.cr],
    ["Status Konsistensi", evaluation.ahp.isConsistent ? "KONSISTEN (CR <= 0,10)" : "TIDAK KONSISTEN (CR > 0,10)"],
    [],
    ["BOBOT PRIORITAS KRITERIA (EIGEN VECTOR)"],
    ["Kode", "Nama Kriteria", "Atribut", "Bobot (W)", "Persentase (%)"],
    ...sortedCriteria.map((c, idx) => [
      c.code,
      c.name,
      c.attributeType,
      evaluation.ahp.weights[idx] ?? 0,
      Number(((evaluation.ahp.weights[idx] ?? 0) * 100).toFixed(4)),
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan_AHP");

  // Sheet 2: Matriks Pairwise & Normalisasi AHP
  const ahpSheetRows: unknown[][] = [
    ["MATRIKS PERBANDINGAN BERPASANGAN (A)"],
    ["Kriteria", ...sortedCriteria.map((c) => c.code)],
    ...sortedCriteria.map((c, i) => [
      `${c.code} - ${c.name}`,
      ...(evaluation.ahp.matrixA[i] ?? []),
    ]),
    ["Jumlah Kolom (Sj)", ...evaluation.ahp.columnSums],
    [],
    ["MATRIKS NORMALISASI AHP & VEKTOR KONSISTENSI"],
    ["Kriteria", ...sortedCriteria.map((c) => c.code), "Jumlah Baris", "Bobot (W)", "Weighted Sum", "Consistency Vector"],
    ...sortedCriteria.map((c, i) => [
      `${c.code} - ${c.name}`,
      ...(evaluation.ahp.normalizedMatrix[i] ?? []),
      evaluation.ahp.rowSums[i] ?? 0,
      evaluation.ahp.weights[i] ?? 0,
      evaluation.ahp.weightedSum[i] ?? 0,
      evaluation.ahp.consistencyVector[i] ?? 0,
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ahpSheetRows), "Matriks_AHP");

  // Sheet 3: Matriks X & Pembagi Euclidean
  const xRows: unknown[][] = [
    ["MATRIKS KEPUTUSAN AWAL (X)"],
    ["Kode", "Nama Vendor", "Status Data", ...sortedCriteria.map((c) => c.code)],
    ...vendors.map((v, i) => [
      v.code,
      v.name,
      v.dataType,
      ...(evaluation.topsis.rawMatrix[i] ?? []),
    ]),
    ["Pembagi Euclidean", "", "", ...evaluation.topsis.divisors],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(xRows), "Matriks_X");

  // Sheet 4: Matriks R & Y
  const rRows: unknown[][] = [
    ["MATRIKS TERNORMALISASI (Rij)"],
    ["Kode", "Nama Vendor", ...sortedCriteria.map((c) => `R_${c.code}`)],
    ...vendors.map((v, i) => [v.code, v.name, ...(evaluation.topsis.rMatrix[i] ?? [])]),
    [],
    ["MATRIKS TERNORMALISASI TERBOBOT (Yij)"],
    ["Kode", "Nama Vendor", ...sortedCriteria.map((c) => `Y_${c.code}`)],
    ...vendors.map((v, i) => [v.code, v.name, ...(evaluation.topsis.yMatrix[i] ?? [])]),
    ["Solusi Ideal Positif (A+)", "", ...evaluation.topsis.idealPositive],
    ["Solusi Ideal Negatif (A-)", "", ...evaluation.topsis.idealNegative],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rRows), "Matriks_R_Y");

  // Sheet 5: Peringkat TOPSIS vs SAW
  const rankRows: unknown[][] = [
    ["PERINGKAT AKHIR TOPSIS & KOMPARASI SAW"],
    [
      "Rank TOPSIS",
      "Kode",
      "Nama Vendor",
      "Status Data",
      "Jarak D+",
      "Jarak D-",
      "Skor TOPSIS (Vi)",
      "Skor SAW",
      "Rank SAW",
      "|Delta Rank|",
    ],
    ...evaluation.topsis.rankings.map((t) => {
      const s = evaluation.saw.byVendorCode[t.code];
      const sawRank = s?.rank ?? t.rank;
      return [
        t.rank,
        t.code,
        t.name,
        t.dataType,
        t.dPlus,
        t.dMinus,
        t.score,
        s?.score ?? 0,
        sawRank,
        Math.abs(t.rank - sawRank),
      ];
    }),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rankRows), "Ranking_TOPSIS_SAW");

  XLSX.writeFile(wb, `Audit_SPK_AHP_TOPSIS_${period.code}.xlsx`);
}
