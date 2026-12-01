import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  CreatePeriodSchema,
  LockPeriodSchema,
  StatelessEvaluateSchema,
  SyncPeriodSchema,
  UpdatePeriodSchema,
} from "./schemas/dss.schemas";

export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent("securitySchemes", "ApiKeyAuth", {
    type: "apiKey",
    in: "header",
    name: "x-api-key",
    description:
      "API Key untuk akses webservice eksternal. Default seed key: neo_live_default_key_2026",
  });

  const GenericSuccess = z.object({
    success: z.literal(true),
    timestamp: z.string(),
    data: z.unknown(),
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/periods",
    tags: ["Manajemen Periode"],
    summary: "Daftar seluruh periode evaluasi SPK",
    security: [{ ApiKeyAuth: [] }],
    responses: {
      200: {
        description: "Daftar periode beserta status DRAFT/LOCKED dan nilai CR",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/periods",
    tags: ["Manajemen Periode"],
    summary: "Buat periode SPK baru (opsional clone dari periode existing)",
    security: [{ ApiKeyAuth: [] }],
    request: {
      body: {
        content: { "application/json": { schema: CreatePeriodSchema } },
      },
    },
    responses: {
      201: {
        description: "Periode berhasil dibuat",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/periods/{id}",
    tags: ["Manajemen Periode"],
    summary: "Perbarui judul atau deskripsi periode (khusus DRAFT)",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: {
        content: { "application/json": { schema: UpdatePeriodSchema } },
      },
    },
    responses: {
      200: { description: "Periode diperbarui" },
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/periods/{id}",
    tags: ["Manajemen Periode"],
    summary: "Hapus periode (khusus DRAFT)",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: { description: "Periode berhasil dihapus" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/periods/{id}/bootstrap",
    tags: ["Web Client (Thin Server)"],
    summary: "Initial Batch Load seluruh data mentah 1 periode (~10 KB)",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: {
        description: "Dataset mentah periode untuk thick-client Zustand store",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/periods/{id}/sync",
    tags: ["Web Client (Thin Server)"],
    summary: "Batch Upsert perubahan kriteria, AHP, dan skor vendor ke MySQL",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: {
        content: { "application/json": { schema: SyncPeriodSchema } },
      },
    },
    responses: {
      200: {
        description: "Sinkronisasi berhasil dan hasil tersimpan di MySQL",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/periods/{id}/lock",
    tags: ["Web Client (Thin Server)"],
    summary: "Kunci periode keputusan menjadi LOCKED permanen (menolak jika CR > 0,10)",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: {
        content: { "application/json": { schema: LockPeriodSchema } },
      },
    },
    responses: {
      200: { description: "Periode berhasil dikunci secara permanen" },
      422: { description: "CR melebihi 0,10 sehingga tidak dapat dikunci" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/periods/{id}/results",
    tags: ["Webservice Eksternal"],
    summary: "Ambil hasil keputusan akhir (bobot AHP, uji CR, ranking TOPSIS & SAW) tersimpan",
    security: [{ ApiKeyAuth: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: {
        description: "Hasil ranking dan bobot prioritas tersimpan di MySQL",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/webservice/evaluate",
    tags: ["Webservice Eksternal"],
    summary: "Kalkulasi stateless on-demand AHP + TOPSIS + SAW tanpa menyimpan ke DB",
    description:
      "Menerima matriks AHP (pasangan segitiga atas atau matriks 2D) dan skor vendor (ketat 1-5). Jika CR > 0,10, tetap mengembalikan hasil kalkulasi beserta flag isConsistent: false.",
    security: [{ ApiKeyAuth: [] }],
    request: {
      body: {
        content: { "application/json": { schema: StatelessEvaluateSchema } },
      },
    },
    responses: {
      200: {
        description: "Seluruh tahapan kalkulasi AHP, TOPSIS, dan SAW",
        content: { "application/json": { schema: GenericSuccess } },
      },
    },
  });

  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "NeoVendor DSS — Open REST Webservice API",
      version: "1.2.0",
      description:
        "Dokumentasi OpenAPI 3.1 untuk Sistem Pendukung Keputusan Pemilihan Supplier berbasis Hybrid AHP–TOPSIS (PT. Neostarindo).",
    },
    servers: [
      {
        url: "/",
        description: "NeoVendor DSS Server",
      },
    ],
  });
}
