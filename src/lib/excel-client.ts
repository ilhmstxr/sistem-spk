"use client";

import * as XLSX from "xlsx";
import type { DssEvaluationResult, VendorDataType } from "@/core/dss-engine";
import type { StoreCriterion, StorePeriod, StoreVendor } from "@/stores/useDssStore";

export interface ParsedVendorImportResult {
  validVendors: StoreVendor[];
  errors: string[];
}

export interface ParsedMasterWorkbookResult {
  criteria: StoreCriterion[];
  vendors: StoreVendor[];
  errors: string[];
  warnings: string[];
}

const BASE_HEADERS = ["Kode", "Nama Vendor", "Status Data", "PIC / Keterangan"];
const CRITERIA_HEADERS = [
  "Kode",
  "Nama Kriteria",
  "Skala 1",
  "Skala 2",
  "Skala 3",
  "Skala 4",
  "Skala 5",
];

/**
 * Generates and downloads the official Step 1 Master Excel Template (Kriteria + Vendor + Petunjuk).
 * Users fill their criteria list in Sheet "Kriteria" and vendor scores in Sheet "Vendor".
 */
export function downloadMasterWorkbookTemplate() {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Kriteria (2 example rows; user edits/adds up to 15 criteria)
  const criteriaRows = [
    CRITERIA_HEADERS,
    [
      "C1",
      "Konsistensi Kualitas",
      "Sering cacat/retur",
      "Kurang stabil",
      "Standar",
      "Baik dan konsisten",
      "Zero defect & konsisten per batch",
    ],
    [
      "C2",
      "Harga",
      "Sangat mahal (> pasar)",
      "Di atas pasar",
      "Rata-rata pasar",
      "Kompetitif",
      "Sangat kompetitif/murah",
    ],
  ];
  const wsCrit = XLSX.utils.aoa_to_sheet(criteriaRows);
  wsCrit["!cols"] = [
    { wch: 10 },
    { wch: 28 },
    { wch: 24 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCrit, "Kriteria");

  // Sheet 2: Vendor (columns match criteria codes C1, C2, ...)
  const vendorRows = [
    [...BASE_HEADERS, "C1", "C2"],
    ["A01", "PT Contoh Supplier Utama", "ACTUAL", "Data Lapangan", 5, 4],
    ["A02", "CV Contoh Alternatif", "SIMULATION", "Simulasi", 4, 5],
  ];
  const wsVend = XLSX.utils.aoa_to_sheet(vendorRows);
  wsVend["!cols"] = [
    { wch: 10 },
    { wch: 30 },
    { wch: 14 },
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsVend, "Vendor");

  // Sheet 3: Petunjuk
  const guideRows = [
    ["PANDUAN TEMPLATE UPLOAD MASTER SPK — NEOVENDOR DSS"],
    [""],
    ["Bagian", "Aturan Pengisian"],
    [
      "Sheet Kriteria",
      "Isi minimal 2 dan maksimal 15 kriteria. Kolom Kode harus unik (misal C1, C2, C3...). Semua kriteria otomatis bertipe BENEFIT (skor 5 = terbaik).",
    ],
    [
      "Kolom Skala 1 - 5",
      "Opsional, berisi deskripsi rubrik penilaian dari skor 1 (terburuk) hingga 5 (terbaik).",
    ],
    [
      "Sheet Vendor",
      "Header kolom skor setelah 'PIC / Keterangan' harus diawali kode kriteria yang sama persis dengan Sheet Kriteria (contoh: 'C1' atau 'C1 - Konsistensi Kualitas').",
    ],
    [
      "Status Data Vendor",
      "Isi tepat dengan ACTUAL (data lapangan) atau SIMULATION (data simulasi).",
    ],
    [
      "Skor Vendor",
      "Wajib angka antara 1 sampai 5. Jika Sheet Vendor dikosongkan, Anda tetap bisa mengunggah kriteria terlebih dahulu lalu mengisi vendor di menu Matriks Vendor.",
    ],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide["!cols"] = [{ wch: 24 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Petunjuk");

  XLSX.writeFile(wb, "Template_SPK_NeoVendor.xlsx");
}

/**
 * Strictly parses the uploaded Master Workbook (.xlsx) containing Sheet "Kriteria" (required)
 * and Sheet "Vendor" (optional or populated).
 */
export async function parseMasterWorkbookFile(
  file: File
): Promise<ParsedMasterWorkbookResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });

  const errors: string[] = [];
  const warnings: string[] = [];

  const critSheetName = wb.SheetNames.find(
    (n) => n.trim().toLowerCase() === "kriteria"
  );
  if (!critSheetName) {
    return {
      criteria: [],
      vendors: [],
      errors: [
        'Worksheet "Kriteria" tidak ditemukan. Unduh dan gunakan Template_SPK_NeoVendor.xlsx resmi.',
      ],
      warnings: [],
    };
  }

  const wsCrit = wb.Sheets[critSheetName];
  const critRows = XLSX.utils.sheet_to_json<unknown[]>(wsCrit, {
    header: 1,
    defval: "",
  });

  if (critRows.length < 2) {
    return {
      criteria: [],
      vendors: [],
      errors: ['Sheet "Kriteria" kosong. Isi minimal 2 baris kriteria.'],
      warnings: [],
    };
  }

  const critHeader = critRows[0].map((c) => String(c ?? "").trim().toLowerCase());
  if (critHeader[0] !== "kode" || critHeader[1] !== "nama kriteria") {
    errors.push(
      'Header Sheet "Kriteria" kolom 1-2 harus "Kode" dan "Nama Kriteria" sesuai template.'
    );
    return { criteria: [], vendors: [], errors, warnings };
  }

  const parsedCriteria: StoreCriterion[] = [];
  const seenCritCodes = new Set<string>();

  for (let r = 1; r < critRows.length; r++) {
    const row = critRows[r];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;
    const rowNum = r + 1;

    const code = String(row[0] ?? "").trim().toUpperCase();
    const name = String(row[1] ?? "").trim();

    if (!code) {
      errors.push(`Sheet Kriteria baris ${rowNum}: Kode kriteria wajib diisi.`);
      continue;
    }
    if (seenCritCodes.has(code)) {
      errors.push(`Sheet Kriteria baris ${rowNum}: Kode "${code}" duplikat.`);
      continue;
    }
    if (!name) {
      errors.push(`Sheet Kriteria baris ${rowNum} (${code}): Nama kriteria wajib diisi.`);
      continue;
    }

    seenCritCodes.add(code);
    parsedCriteria.push({
      code,
      name,
      attributeType: "BENEFIT",
      sortOrder: parsedCriteria.length + 1,
      scaleRubric: {
        "1": String(row[2] ?? "").trim() || "Sangat kurang",
        "2": String(row[3] ?? "").trim() || "Kurang",
        "3": String(row[4] ?? "").trim() || "Cukup / Standar",
        "4": String(row[5] ?? "").trim() || "Baik",
        "5": String(row[6] ?? "").trim() || "Sangat baik / Optimal",
      },
    });
  }

  if (parsedCriteria.length < 2) {
    errors.push("Minimal harus ada 2 kriteria yang valid untuk perhitungan AHP.");
  }
  if (parsedCriteria.length > 15) {
    errors.push("Maksimal 15 kriteria didukung oleh tabel Random Index Saaty.");
  }

  if (errors.length > 0) {
    return { criteria: [], vendors: [], errors, warnings };
  }

  // Parse Sheet "Vendor" if present
  const vendorSheetName = wb.SheetNames.find((n) =>
    ["vendor", "template_vendor", "data_vendor"].includes(n.trim().toLowerCase())
  );

  const parsedVendors: StoreVendor[] = [];
  if (!vendorSheetName) {
    warnings.push(
      'Sheet "Vendor" tidak ditemukan. Hanya data kriteria yang akan dimuat; Anda dapat mengunggah vendor di menu Matriks Vendor.'
    );
    return { criteria: parsedCriteria, vendors: [], errors, warnings };
  }

  const wsVend = wb.Sheets[vendorSheetName];
  const vendRows = XLSX.utils.sheet_to_json<unknown[]>(wsVend, {
    header: 1,
    defval: "",
  });

  if (vendRows.length < 2) {
    warnings.push(
      'Sheet "Vendor" belum berisi baris data. Anda dapat menambah atau mengunggah data vendor setelah ini.'
    );
    return { criteria: parsedCriteria, vendors: [], errors, warnings };
  }

  const vendHeader = vendRows[0].map((c) => String(c ?? "").trim());
  for (let i = 0; i < BASE_HEADERS.length; i++) {
    if (vendHeader[i]?.toLowerCase() !== BASE_HEADERS[i].toLowerCase()) {
      errors.push(
        `Sheet Vendor kolom ke-${i + 1} harus bernama "${BASE_HEADERS[i]}" (ditemukan "${vendHeader[i] || "-"}").`
      );
    }
  }

  const critColumnMap: { code: string; colIndex: number }[] = [];
  for (const c of parsedCriteria) {
    const idx = vendHeader.findIndex(
      (h) =>
        h.toUpperCase() === c.code.toUpperCase() ||
        h.toUpperCase().startsWith(`${c.code.toUpperCase()} `) ||
        h.toUpperCase().startsWith(`${c.code.toUpperCase()}-`)
    );
    if (idx === -1) {
      errors.push(
        `Sheet Vendor tidak memiliki kolom skor untuk kriteria "${c.code} (${c.name})".`
      );
    } else {
      critColumnMap.push({ code: c.code, colIndex: idx });
    }
  }

  if (errors.length > 0) {
    return { criteria: [], vendors: [], errors, warnings };
  }

  const seenVendorCodes = new Set<string>();
  for (let r = 1; r < vendRows.length; r++) {
    const row = vendRows[r];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;
    const rowNum = r + 1;

    const code = String(row[0] ?? "").trim().toUpperCase();
    const name = String(row[1] ?? "").trim();
    const rawType = String(row[2] ?? "").trim().toUpperCase();
    const picInfo = String(row[3] ?? "").trim() || null;

    if (!code) {
      errors.push(`Sheet Vendor baris ${rowNum}: Kode vendor wajib diisi.`);
      continue;
    }
    if (seenVendorCodes.has(code)) {
      errors.push(`Sheet Vendor baris ${rowNum}: Kode vendor "${code}" duplikat.`);
      continue;
    }
    seenVendorCodes.add(code);

    if (!name) {
      errors.push(`Sheet Vendor baris ${rowNum} (${code}): Nama vendor wajib diisi.`);
      continue;
    }

    let dataType: VendorDataType = "ACTUAL";
    if (rawType === "ACTUAL" || rawType === "AKTUAL" || rawType === "") {
      dataType = "ACTUAL";
    } else if (rawType === "SIMULATION" || rawType === "SIMULASI") {
      dataType = "SIMULATION";
    } else {
      errors.push(
        `Sheet Vendor baris ${rowNum} (${code}): Status Data "${rawType}" harus ACTUAL atau SIMULATION.`
      );
      continue;
    }

    const scores: Record<string, number> = {};
    let rowBadScore = false;
    for (const cm of critColumnMap) {
      const rawCell = row[cm.colIndex];
      const numVal = Number(String(rawCell ?? "").trim().replace(",", "."));
      if (!Number.isFinite(numVal) || numVal < 1 || numVal > 5) {
        errors.push(
          `Sheet Vendor baris ${rowNum} (${code}), kriteria ${cm.code}: Skor "${rawCell}" harus angka 1 sampai 5.`
        );
        rowBadScore = true;
      } else {
        scores[cm.code] = Number(numVal.toFixed(4));
      }
    }

    if (!rowBadScore) {
      parsedVendors.push({ code, name, dataType, picInfo, scores });
    }
  }

  return {
    criteria: errors.length === 0 ? parsedCriteria : [],
    vendors: errors.length === 0 ? parsedVendors : [],
    errors,
    warnings,
  };
}

/**
 * Generates and downloads a strict Vendor-only Excel template matching active period's criteria.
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
      "Data Lapangan",
      ...sortedCriteria.map(() => 4),
    ],
    [
      "A02",
      "CV Contoh Simulasi",
      "SIMULATION",
      "Simulasi",
      ...sortedCriteria.map(() => 3),
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  ws["!cols"] = [
    { wch: 10 },
    { wch: 32 },
    { wch: 14 },
    { wch: 28 },
    ...sortedCriteria.map(() => ({ wch: 24 })),
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Template_Vendor");

  const guideRows = [
    ["PANDUAN PENGISIAN TEMPLATE IMPORT VENDOR NEOVENDOR DSS"],
    [""],
    ["Kolom", "Aturan Validasi"],
    ["Kode", "Wajib diisi, unik per periode (contoh: A01, A02)."],
    ["Nama Vendor", "Wajib diisi, nama lengkap supplier."],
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
 * Strictly parses an uploaded vendor .xlsx file matching active period's criteria.
 */
export async function parseVendorTemplateFile(
  file: File,
  criteria: StoreCriterion[]
): Promise<ParsedVendorImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });

  const sheetName =
    wb.SheetNames.find((n) =>
      ["template_vendor", "vendor", "data_vendor"].includes(n.trim().toLowerCase())
    ) || wb.SheetNames[0];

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

  for (let i = 0; i < BASE_HEADERS.length; i++) {
    if (headerRow[i]?.toLowerCase() !== BASE_HEADERS[i].toLowerCase()) {
      errors.push(
        `Kolom ke-${i + 1} harus bernama "${BASE_HEADERS[i]}" (ditemukan "${headerRow[i] || "-"}"). Gunakan template resmi aplikasi.`
      );
    }
  }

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
 * Exports full multi-sheet Excel audit workbook client-side.
 */
export function exportAuditExcel(
  period: StorePeriod,
  criteria: StoreCriterion[],
  vendors: StoreVendor[],
  evaluation: DssEvaluationResult
) {
  const wb = XLSX.utils.book_new();
  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);

  const summaryRows: unknown[][] = [
    ["LAPORAN AUDIT PERHITUNGAN SPK HYBRID AHP-TOPSIS — PT. NEOSTARINDO"],
    ["Kode Periode", period.code],
    ["Judul Periode", period.title],
    ["Status Periode", period.status],
    [
      "Metode Pembobotan",
      evaluation.weightMode === "CUSTOM"
        ? "Custom Bobot per Kategori"
        : "Matriks Perbandingan Berpasangan AHP",
    ],
    ["Waktu Ekspor", new Date().toLocaleString("id-ID")],
    [],
    ["RINGKASAN UJI KONSISTENSI AHP"],
    ["Jumlah Kriteria (n)", evaluation.ahp.criteriaCount],
    ["Lambda Max", evaluation.ahp.lambdaMax],
    ["Consistency Index (CI)", evaluation.ahp.ci],
    ["Random Index (RI)", evaluation.ahp.ri],
    ["Consistency Ratio (CR)", evaluation.ahp.cr],
    [
      "Status Konsistensi",
      evaluation.ahp.isConsistent ? "KONSISTEN (CR <= 0,10)" : "TIDAK KONSISTEN (CR > 0,10)",
    ],
    [],
    ["BOBOT PRIORITAS AKTIF"],
    ["Kode", "Nama Kriteria", "Atribut", "Bobot Aktif (W)", "Persentase (%)"],
    ...sortedCriteria.map((c, idx) => [
      c.code,
      c.name,
      c.attributeType,
      evaluation.activeWeights[idx] ?? 0,
      Number(((evaluation.activeWeights[idx] ?? 0) * 100).toFixed(4)),
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), "Ringkasan_Bobot");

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
    [
      "Kriteria",
      ...sortedCriteria.map((c) => c.code),
      "Jumlah Baris",
      "Bobot AHP (W)",
      "Weighted Sum",
      "Consistency Vector",
    ],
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
