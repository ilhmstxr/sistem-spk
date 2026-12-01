import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { evaluateDss } from "../src/core/dss-engine";
import {
  NEOSTARINDO_CRITERIA,
  NEOSTARINDO_PAIRWISE_UPPER,
  NEOSTARINDO_VENDORS,
} from "../src/core/dss-engine/neostarindo-dataset";

const prisma = new PrismaClient();

function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

async function main() {
  const defaultKey = process.env.DEFAULT_API_KEY || "neo_live_default_key_2026";
  const keyHash = hashApiKey(defaultKey);

  // 1. Upsert Default API Key
  await prisma.apiKey.upsert({
    where: { keyHash },
    update: { isActive: true, clientName: "ERP_Neostarindo" },
    create: {
      clientName: "ERP_Neostarindo",
      keyHash,
      isActive: true,
    },
  });

  // 2. Check or Reset Period SPK-2026-Q4
  const periodCode = "SPK-2026-Q4";
  const existing = await prisma.decisionPeriod.findUnique({
    where: { code: periodCode },
  });

  if (existing) {
    console.log(`Periode ${periodCode} sudah ada di database. Lewati re-seed periode.`);
    return;
  }

  // Evaluate full DSS results for persistence
  const evaluation = evaluateDss({
    criteria: NEOSTARINDO_CRITERIA.map((c) => ({
      code: c.code,
      name: c.name,
      attributeType: c.attributeType,
      sortOrder: c.sortOrder,
    })),
    pairwise: NEOSTARINDO_PAIRWISE_UPPER,
    vendors: NEOSTARINDO_VENDORS.map((v) => ({
      code: v.code,
      name: v.name,
      dataType: v.dataType,
      picInfo: v.picInfo,
      scores: v.scores,
    })),
  });

  await prisma.$transaction(async (tx) => {
    const period = await tx.decisionPeriod.create({
      data: {
        code: periodCode,
        title: "Evaluasi & Pemilihan Supplier Bahan Baku PT. Neostarindo Q4 2026",
        description:
          "Periode evaluasi supplier masterbatch, pigmen, dan resin PT. Neostarindo (21 vendor aktual + 9 vendor simulasi kuartil).",
        status: "DRAFT",
      },
    });

    const criterionIdByCode = new Map<string, string>();
    for (const c of NEOSTARINDO_CRITERIA) {
      const created = await tx.criterion.create({
        data: {
          periodId: period.id,
          code: c.code,
          name: c.name,
          attributeType: c.attributeType,
          sortOrder: c.sortOrder,
          scaleRubric: c.scaleRubric,
          computedWeight: evaluation.ahp.weightsByCode[c.code],
        },
      });
      criterionIdByCode.set(c.code, created.id);
    }

    // Upper-triangle pairwise comparisons
    for (const pair of NEOSTARINDO_PAIRWISE_UPPER) {
      const rowId = criterionIdByCode.get(pair.rowCode)!;
      const colId = criterionIdByCode.get(pair.colCode)!;
      await tx.ahpPairwise.create({
        data: {
          periodId: period.id,
          rowCriterionId: rowId,
          colCriterionId: colId,
          saatyValue: pair.value,
          isUpperTri: true,
        },
      });
    }

    await tx.ahpSummary.create({
      data: {
        periodId: period.id,
        criteriaCount: evaluation.ahp.criteriaCount,
        lambdaMax: evaluation.ahp.lambdaMax,
        ci: evaluation.ahp.ci,
        ri: evaluation.ahp.ri,
        cr: evaluation.ahp.cr,
        isConsistent: evaluation.ahp.isConsistent,
      },
    });

    for (const v of NEOSTARINDO_VENDORS) {
      const tRank = evaluation.topsis.byVendorCode[v.code];
      const sRank = evaluation.saw.byVendorCode[v.code];
      const createdVendor = await tx.vendor.create({
        data: {
          periodId: period.id,
          code: v.code,
          name: v.name,
          dataType: v.dataType,
          picInfo: v.picInfo,
          topsisScore: tRank?.score ?? null,
          topsisRank: tRank?.rank ?? null,
          sawScore: sRank?.score ?? null,
          sawRank: sRank?.rank ?? null,
        },
      });

      await tx.vendorScore.createMany({
        data: NEOSTARINDO_CRITERIA.map((c) => ({
          vendorId: createdVendor.id,
          criterionId: criterionIdByCode.get(c.code)!,
          rawScore: v.scores[c.code],
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        periodId: period.id,
        action: "CREATE_PERIOD",
        actorName: "System Seeder",
        detail: {
          message: "Inisialisasi data master PT. Neostarindo (7 kriteria, 30 vendor)",
          cr: evaluation.ahp.cr,
          top1: evaluation.topsis.rankings[0]?.code,
        },
      },
    });
  });

  console.log(
    `Seed selesai: ${periodCode} | CR = ${evaluation.ahp.cr.toFixed(6)} | Top #1 = ${evaluation.topsis.rankings[0]?.code} (${evaluation.topsis.rankings[0]?.name})`
  );
}

main()
  .catch((err) => {
    console.error("Seed gagal:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
