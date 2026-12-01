import type { AhpPairwiseInput, AttributeType, VendorDataType } from "./types";

export interface SeedCriterionDef {
  code: string;
  name: string;
  attributeType: AttributeType;
  sortOrder: number;
  scaleRubric: Record<string, string>;
}

export interface SeedVendorDef {
  code: string;
  name: string;
  dataType: VendorDataType;
  picInfo: string | null;
  scores: Record<string, number>;
}

export const NEOSTARINDO_CRITERIA: SeedCriterionDef[] = [
  {
    code: "C1",
    name: "Konsistensi Kualitas",
    attributeType: "BENEFIT",
    sortOrder: 1,
    scaleRubric: {
      "1": "Sering cacat/retur (> 5% batch bermasalah)",
      "2": "Kualitas kurang stabil, perlu sortir ulang berkala",
      "3": "Kualitas standar, variasi minor antar batch",
      "4": "Kualitas baik dan konsisten, keluhan sangat jarang",
      "5": "Zero defect & konsisten per batch (COA lengkap)",
    },
  },
  {
    code: "C2",
    name: "Harga",
    attributeType: "BENEFIT",
    sortOrder: 2,
    scaleRubric: {
      "1": "Sangat mahal (> 15% di atas harga pasar)",
      "2": "Relatif mahal (5% - 15% di atas rata-rata pasar)",
      "3": "Sesuai rata-rata harga pasar",
      "4": "Kompetitif (sedikit di bawah pasar / diskon volume)",
      "5": "Sangat kompetitif/murah dengan kontrak harga stabil",
    },
  },
  {
    code: "C3",
    name: "Kapasitas Produksi",
    attributeType: "BENEFIT",
    sortOrder: 3,
    scaleRubric: {
      "1": "Kapasitas kecil/terbatas, sering antre produksi",
      "2": "Kapasitas pas-pasan untuk pesanan reguler",
      "3": "Kapasitas memadai untuk kebutuhan bulanan normal",
      "4": "Kapasitas besar, mampu menangani lonjakan order",
      "5": "Kapasitas pabrik besar (> kebutuhan bulanan & multi-line)",
    },
  },
  {
    code: "C4",
    name: "Variasi Produk",
    attributeType: "BENEFIT",
    sortOrder: 4,
    scaleRubric: {
      "1": "Sangat terbatas (1 - 2 jenis produk saja)",
      "2": "Terbatas pada beberapa warna/grade dasar",
      "3": "Cukup bervariasi untuk kebutuhan umum",
      "4": "Lengkap untuk mayoritas spesifikasi warna & resin",
      "5": "Sangat lengkap (masterbatch, pigmen, aditif, custom color)",
    },
  },
  {
    code: "C5",
    name: "Ketepatan Pengiriman",
    attributeType: "BENEFIT",
    sortOrder: 5,
    scaleRubric: {
      "1": "Sering terlambat (> 3 hari dari jadwal PO)",
      "2": "Kadang terlambat 2 - 3 hari",
      "3": "Umumnya tepat waktu (toleransi 1 hari)",
      "4": "Tepat waktu secara konsisten (> 90% OTD)",
      "5": "Selalu tepat waktu (on-time delivery 100% + tracking)",
    },
  },
  {
    code: "C6",
    name: "Ketersediaan Stok",
    attributeType: "BENEFIT",
    sortOrder: 6,
    scaleRubric: {
      "1": "Indent lama / sering kosong (> 2 minggu)",
      "2": "Stok terbatas, perlu pre-order 1 - 2 minggu",
      "3": "Stok reguler tersedia untuk item fast-moving",
      "4": "Buffer stock baik, pengiriman cepat 1 - 2 hari",
      "5": "Ready stock berkelanjutan dengan safety stock terjamin",
    },
  },
  {
    code: "C7",
    name: "Fleksibilitas Pembayaran",
    attributeType: "BENEFIT",
    sortOrder: 7,
    scaleRubric: {
      "1": "Cash Before Delivery (CBD) / DP 100%",
      "2": "Cash on Delivery (COD) / TOP < 7 hari",
      "3": "Term of Payment (TOP) 14 hari",
      "4": "Term of Payment (TOP) 30 hari",
      "5": "Tempo panjang (TOP 45 - 60 hari & fleksibel)",
    },
  },
];

export const NEOSTARINDO_PAIRWISE_UPPER: AhpPairwiseInput[] = [
  { rowCode: "C1", colCode: "C2", value: 0.5 },
  { rowCode: "C1", colCode: "C3", value: 2 },
  { rowCode: "C1", colCode: "C4", value: 4 },
  { rowCode: "C1", colCode: "C5", value: 4 },
  { rowCode: "C1", colCode: "C6", value: 2 },
  { rowCode: "C1", colCode: "C7", value: 2 },
  { rowCode: "C2", colCode: "C3", value: 2 },
  { rowCode: "C2", colCode: "C4", value: 6 },
  { rowCode: "C2", colCode: "C5", value: 6 },
  { rowCode: "C2", colCode: "C6", value: 2 },
  { rowCode: "C2", colCode: "C7", value: 3 },
  { rowCode: "C3", colCode: "C4", value: 3 },
  { rowCode: "C3", colCode: "C5", value: 3 },
  { rowCode: "C3", colCode: "C6", value: 1 },
  { rowCode: "C3", colCode: "C7", value: 2 },
  { rowCode: "C4", colCode: "C5", value: 1 },
  { rowCode: "C4", colCode: "C6", value: 1 / 3 },
  { rowCode: "C4", colCode: "C7", value: 0.5 },
  { rowCode: "C5", colCode: "C6", value: 1 / 3 },
  { rowCode: "C5", colCode: "C7", value: 0.5 },
  { rowCode: "C6", colCode: "C7", value: 2 },
];

function makeVendor(
  code: string,
  name: string,
  dataType: VendorDataType,
  picInfo: string | null,
  s: [number, number, number, number, number, number, number]
): SeedVendorDef {
  return {
    code,
    name,
    dataType,
    picInfo,
    scores: {
      C1: s[0],
      C2: s[1],
      C3: s[2],
      C4: s[3],
      C5: s[4],
      C6: s[5],
      C7: s[6],
    },
  };
}

export const NEOSTARINDO_VENDORS: SeedVendorDef[] = [
  makeVendor("A01", "PT Inabata Creation Indonesia", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 2, 5, 1, 3, 4, 1]),
  makeVendor("A02", "Andi (Perorangan)", "ACTUAL", "Data Lapangan PT. Neostarindo", [3, 4, 2, 4, 2, 2, 5]),
  makeVendor("A03", "CV Berkat Jaya Plastik", "ACTUAL", "Data Lapangan PT. Neostarindo", [2, 5, 2, 5, 3, 3, 5]),
  makeVendor("A04", "PT Tri Cipta Agung Sejahtera (TASCO)", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 2, 3, 4, 4, 3, 3]),
  makeVendor("A05", "UD Wijaya Plastik", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 4, 2, 2, 3, 1, 5]),
  makeVendor("A06", "PT Mandiri Sukses Abadi", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 3, 3, 4, 3, 3, 4]),
  makeVendor("A07", "PT Surya Mega Cemerlang", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 3, 4, 4, 4, 2, 3]),
  makeVendor("A08", "PT Cipta Surya Plastindo", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 4, 3, 3, 2, 4, 1]),
  makeVendor("A09", "PT CSS", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 4, 4, 1, 3, 4, 4]),
  makeVendor("A10", "Karya Plastik Surabaya", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 4, 4, 2, 3, 4, 2]),
  makeVendor("A11", "Lotte Chemical Indonesia", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 1, 5, 3, 5, 5, 1]),
  makeVendor("A12", "PT Poly Color Prima", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 3, 3, 2, 4, 4, 2]),
  makeVendor("A13", "PT Duta Budi Tulusrejo", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 2, 3, 2, 3, 3, 4]),
  makeVendor("A14", "PT Terra Sukses Ultima", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 3, 4, 2, 3, 4, 3]),
  makeVendor("A15", "PT Surya Color", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 3, 2, 3, 4, 3, 5]),
  makeVendor("A16", "PT Halim Sarana Cahaya Semesta", "ACTUAL", "Data Lapangan PT. Neostarindo", [5, 4, 4, 2, 2, 3, 2]),
  makeVendor("A17", "Gunawan (Perorangan)", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 3, 2, 3, 4, 4, 5]),
  makeVendor("A18", "Pigmenia", "ACTUAL", "Data Lapangan PT. Neostarindo", [3, 4, 2, 3, 4, 3, 5]),
  makeVendor("A19", "PT Multi Chem Surya Utama", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 5, 3, 2, 5, 4, 2]),
  makeVendor("A20", "PT Polycolor", "ACTUAL", "Data Lapangan PT. Neostarindo", [4, 4, 3, 2, 5, 4, 1]),
  makeVendor("A21", "PT Chemindo", "ACTUAL", "Data Lapangan PT. Neostarindo", [3, 4, 3, 2, 4, 3, 5]),
  makeVendor("A22", "PT Plastik Warna Nusantara", "SIMULATION", "Simulasi (Proporsional)", [4, 3, 4, 5, 4, 4, 3]),
  makeVendor("A23", "PT Mitra Polymer Indonesia", "SIMULATION", "Simulasi (Proporsional)", [5, 4, 5, 4, 5, 5, 4]),
  makeVendor("A24", "PT Sumber Warna Abadi", "SIMULATION", "Simulasi (Proporsional)", [3, 5, 3, 4, 3, 4, 4]),
  makeVendor("A25", "PT Indo Masterbatch Sejahtera", "SIMULATION", "Simulasi (Proporsional)", [4, 3, 5, 5, 4, 5, 3]),
  makeVendor("A26", "PT Cahaya Polimer Mandiri", "SIMULATION", "Simulasi (Proporsional)", [5, 2, 4, 4, 5, 4, 5]),
  makeVendor("A27", "PT Global Pigmen Indonesia", "SIMULATION", "Simulasi (Proporsional)", [3, 4, 3, 5, 4, 3, 3]),
  makeVendor("A28", "PT Anugerah Resin Perkasa", "SIMULATION", "Simulasi (Proporsional)", [4, 5, 4, 3, 3, 4, 4]),
  makeVendor("A29", "PT Bintang Colorindo", "SIMULATION", "Simulasi (Proporsional)", [5, 3, 5, 4, 4, 5, 5]),
  makeVendor("A30", "PT Prima Plastik Makmur", "SIMULATION", "Simulasi (Proporsional)", [3, 4, 4, 5, 3, 3, 4]),
];
