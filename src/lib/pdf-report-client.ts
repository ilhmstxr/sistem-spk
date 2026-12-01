"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { DssEvaluationResult } from "@/core/dss-engine";
import { formatNumberId, formatPercentId } from "@/lib/format";
import type { StoreCriterion, StorePeriod, VendorFilterScope } from "@/stores/useDssStore";

export interface ExecutivePdfInput {
  period: StorePeriod;
  criteria: StoreCriterion[];
  allEvaluation: DssEvaluationResult;
  filteredEvaluation: DssEvaluationResult;
  filterScope: VendorFilterScope;
}

function drawDraftWatermark(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.saveGraphicsState();
  doc.setTextColor(225, 228, 232);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(64);
  doc.text("DRAFT", pageWidth / 2, pageHeight / 2, {
    align: "center",
    angle: 40,
  });
  doc.restoreGraphicsState();
}

/**
 * Generates concise Executive Summary PDF report client-side (Portrait A4)
 * with Indonesian comma formatting, DRAFT watermark / LOCKED badge, and signature block.
 */
export function exportExecutivePdfReport({
  period,
  criteria,
  allEvaluation,
  filteredEvaluation,
  filterScope,
}: ExecutivePdfInput) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const printTime = new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  if (period.status === "DRAFT") {
    drawDraftWatermark(doc);
  }

  // Corporate text letterhead
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(margin, 12, contentWidth, 18, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("PT. NEOSTARINDO — DIVISI PROCUREMENT & SUPPLY CHAIN", margin + 5, 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    "Laporan Ringkasan Eksekutif Sistem Pendukung Keputusan (SPK Hybrid AHP–TOPSIS)",
    margin + 5,
    26
  );

  // Status badge on top right
  if (period.status === "LOCKED") {
    doc.setFillColor(5, 150, 105);
  } else {
    doc.setFillColor(217, 119, 6);
  }
  doc.roundedRect(pageWidth - margin - 34, 15, 30, 7, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(
    period.status === "LOCKED" ? "FINAL - LOCKED" : "STATUS: DRAFT",
    pageWidth - margin - 19,
    19.8,
    { align: "center" }
  );

  // Metadata block
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  const scopeLabel =
    filterScope === "ALL"
      ? "Seluruh Vendor (Aktual + Simulasi)"
      : filterScope === "ACTUAL"
      ? "Khusus Vendor Aktual"
      : "Khusus Vendor Simulasi";

  const weightChecksum = allEvaluation.ahp.weights
    .reduce((acc, w) => acc + w, 0)
    .toFixed(4)
    .replace(".", ",");

  autoTable(doc, {
    startY: 34,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: { fontSize: 8.5, cellPadding: 1.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 36 },
      1: { cellWidth: 72 },
      2: { fontStyle: "bold", cellWidth: 32 },
      3: { cellWidth: 42 },
    },
    body: [
      ["Kode Periode", period.code, "Tanggal Cetak", printTime],
      ["Judul Evaluasi", period.title, "Cakupan Data", scopeLabel],
      [
        "Konsistensi AHP",
        `CR = ${formatNumberId(allEvaluation.ahp.cr, 6)} (${
          allEvaluation.ahp.isConsistent ? "KONSISTEN <= 0,10" : "TIDAK KONSISTEN > 0,10"
        })`,
        "Checksum Bobot",
        `Total = ${weightChecksum}`,
      ],
    ],
  });

  // Highlight executive decision boxes
  const topOverall = filteredEvaluation.topsis.rankings[0];
  const topActual = allEvaluation.topsis.rankings.find((r) => r.dataType === "ACTUAL");
  let currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, currentY, contentWidth / 2 - 2, 18, 1.5, 1.5, "FD");
  doc.roundedRect(margin + contentWidth / 2 + 2, currentY, contentWidth / 2 - 2, 18, 1.5, 1.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 118, 110);
  doc.text("REKOMENDASI TERBAIK (#1 CAKUPAN AKTIF)", margin + 4, currentY + 5.5);
  doc.text("REKOMENDASI TERBAIK (#1 VENDOR AKTUAL)", margin + contentWidth / 2 + 6, currentY + 5.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(
    topOverall ? `${topOverall.code} — ${topOverall.name}` : "-",
    margin + 4,
    currentY + 11
  );
  doc.text(
    topActual ? `${topActual.code} — ${topActual.name}` : "-",
    margin + contentWidth / 2 + 6,
    currentY + 11
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    topOverall ? `Skor Preferensi (Vi): ${formatNumberId(topOverall.score, 6)}` : "-",
    margin + 4,
    currentY + 15.5
  );
  doc.text(
    topActual ? `Skor Preferensi (Vi): ${formatNumberId(topActual.score, 6)}` : "-",
    margin + contentWidth / 2 + 6,
    currentY + 15.5
  );

  currentY += 23;

  // Section 1: Bobot Prioritas AHP
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Ringkasan Bobot Prioritas Kriteria (AHP)", margin, currentY);

  const sortedCriteria = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
  autoTable(doc, {
    startY: currentY + 2.5,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [["Kode", "Nama Kriteria", "Atribut", "Bobot Prioritas (W)", "Persentase"]],
    body: sortedCriteria.map((c, idx) => [
      c.code,
      c.name,
      c.attributeType,
      formatNumberId(allEvaluation.ahp.weights[idx] ?? 0, 6),
      formatPercentId(allEvaluation.ahp.weights[idx] ?? 0, 2),
    ]),
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      2: { cellWidth: 22, halign: "center" },
      3: { cellWidth: 36, halign: "right" },
      4: { cellWidth: 26, halign: "right" },
    },
  });

  currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 2: Executive Ranking Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `2. Peringkat Keputusan Akhir Vendor — Metode TOPSIS & Komparasi SAW (${filteredEvaluation.topsis.rankings.length} Vendor)`,
    margin,
    currentY
  );

  autoTable(doc, {
    startY: currentY + 2.5,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 1.7 },
    didDrawPage: (data) => {
      if (data.pageNumber > 1 && period.status === "DRAFT") {
        drawDraftWatermark(doc);
      }
    },
    head: [["Rank", "Kode", "Nama Supplier / Vendor", "Status", "D+", "D-", "Skor Vi", "Rank SAW"]],
    body: filteredEvaluation.topsis.rankings.map((item) => {
      const saw = filteredEvaluation.saw.byVendorCode[item.code];
      return [
        String(item.rank),
        item.code,
        item.name,
        item.dataType === "ACTUAL" ? "Aktual" : "Simulasi",
        formatNumberId(item.dPlus, 4),
        formatNumberId(item.dMinus, 4),
        formatNumberId(item.score, 6),
        saw ? String(saw.rank) : "-",
      ];
    }),
    columnStyles: {
      0: { cellWidth: 11, halign: "center", fontStyle: "bold" },
      1: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 18, halign: "center" },
      4: { cellWidth: 18, halign: "right" },
      5: { cellWidth: 18, halign: "right" },
      6: { cellWidth: 24, halign: "right", fontStyle: "bold" },
      7: { cellWidth: 17, halign: "center" },
    },
  });

  // Signature block
  let sigY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  const pageHeight = doc.internal.pageSize.getHeight();
  if (sigY + 36 > pageHeight - 16) {
    doc.addPage();
    if (period.status === "DRAFT") drawDraftWatermark(doc);
    sigY = 22;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("3. Blok Pengesahan Keputusan", margin, sigY);
  sigY += 6;

  const colW = contentWidth / 3;
  const roles = [
    { label: "Dibuat Oleh,", title: "Staff Procurement" },
    { label: "Diperiksa Oleh,", title: "Kepala Bagian Supply Chain" },
    { label: "Disetujui Oleh,", title: "Direktur Operasional" },
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  roles.forEach((role, idx) => {
    const centerX = margin + colW * idx + colW / 2;
    doc.text(role.label, centerX, sigY, { align: "center" });
    doc.line(centerX - 22, sigY + 18, centerX + 22, sigY + 18);
    doc.setFont("helvetica", "bold");
    doc.text(role.title, centerX, sigY + 23, { align: "center" });
    doc.setFont("helvetica", "normal");
  });

  // Automatic footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dihasilkan otomatis oleh NeoVendor DSS (AHP-TOPSIS Engine) • Dicetak: ${printTime}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: "right",
    });
  }

  doc.save(`Laporan_Eksekutif_SPK_AHP_TOPSIS_${period.code}.pdf`);
}
