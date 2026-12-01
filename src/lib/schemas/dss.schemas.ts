import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export const AttributeTypeSchema = z.enum(["BENEFIT", "COST"]).openapi("AttributeType");
export const VendorDataTypeSchema = z.enum(["ACTUAL", "SIMULATION"]).openapi("VendorDataType");
export const PeriodStatusSchema = z.enum(["DRAFT", "LOCKED"]).openapi("PeriodStatus");
export const WeightModeSchema = z.enum(["AHP", "CUSTOM"]).openapi("WeightMode");

export const CriterionInputSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().min(1).max(20).openapi({ example: "C1" }),
    name: z.string().min(1).max(150).openapi({ example: "Konsistensi Kualitas" }),
    attributeType: AttributeTypeSchema.default("BENEFIT"),
    sortOrder: z.number().int().min(1).max(100),
    scaleRubric: z.record(z.string(), z.string()).default({}),
  })
  .openapi("CriterionInput");

export const PairwisePairSchema = z
  .object({
    rowCode: z.string().min(1).openapi({ example: "C1" }),
    colCode: z.string().min(1).openapi({ example: "C2" }),
    value: z.number().positive().openapi({ example: 0.5 }),
  })
  .openapi("PairwisePair");

export const VendorInputSchema = z
  .object({
    id: z.string().optional(),
    code: z.string().min(1).max(30).openapi({ example: "A01" }),
    name: z.string().min(1).max(200).openapi({ example: "PT Inabata Creation Indonesia" }),
    dataType: VendorDataTypeSchema.default("ACTUAL"),
    picInfo: z.string().max(150).nullable().optional(),
    scores: z.record(
      z.string(),
      z
        .number()
        .min(1, "Skor minimal adalah 1")
        .max(5, "Skor maksimal adalah 5")
    ),
  })
  .openapi("VendorInput");

export const CreatePeriodSchema = z
  .object({
    code: z.string().min(2).max(50).openapi({ example: "SPK-2027-Q1" }),
    title: z
      .string()
      .min(3)
      .max(200)
      .openapi({ example: "Evaluasi Supplier Bahan Baku Q1 2027" }),
    description: z.string().max(1000).nullable().optional(),
    cloneFromPeriodId: z.string().optional(),
    actorName: z.string().max(100).optional(),
  })
  .openapi("CreatePeriodRequest");

export const UpdatePeriodSchema = z
  .object({
    title: z.string().min(3).max(200).optional(),
    description: z.string().max(1000).nullable().optional(),
  })
  .openapi("UpdatePeriodRequest");

export const SyncPeriodSchema = z
  .object({
    actorName: z.string().max(100).optional().default("Procurement Staff"),
    weightMode: WeightModeSchema.optional().default("AHP"),
    weightsConfirmed: z.boolean().optional().default(false),
    customWeights: z.record(z.string(), z.number().min(0)).optional(),
    criteria: z.array(CriterionInputSchema).min(0).max(15),
    pairwise: z.array(PairwisePairSchema),
    vendors: z.array(VendorInputSchema),
  })
  .openapi("SyncPeriodRequest");

export const LockPeriodSchema = z
  .object({
    actorName: z.string().max(100).optional().default("Kepala Bagian Supply Chain"),
  })
  .openapi("LockPeriodRequest");

export const StatelessEvaluateSchema = z
  .object({
    weightMode: WeightModeSchema.optional().default("AHP"),
    customWeights: z.record(z.string(), z.number().min(0)).optional(),
    criteria: z
      .array(
        z.object({
          code: z.string().min(1).max(20).openapi({ example: "C1" }),
          name: z.string().min(1).max(150).openapi({ example: "Konsistensi Kualitas" }),
          attributeType: AttributeTypeSchema.default("BENEFIT"),
          sortOrder: z.number().int().min(1).optional(),
        })
      )
      .min(1)
      .max(15),
    ahpMatrix: z
      .union([
        z.array(PairwisePairSchema),
        z.array(z.array(z.number().positive())),
      ])
      .optional()
      .default([])
      .openapi({
        description:
          "Mendukung daftar pasangan segitiga atas [{rowCode, colCode, value}] atau matriks 2D persegi n x n (opsional jika weightMode = CUSTOM).",
      }),
    vendors: z.array(VendorInputSchema).min(1),
  })
  .openapi("StatelessEvaluateRequest");
