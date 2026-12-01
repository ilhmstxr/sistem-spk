import type { NextRequest } from "next/server";
import { evaluateDss } from "@/core/dss-engine";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { SyncPeriodSchema } from "@/lib/schemas/dss.schemas";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const { id } = await context.params;
  const period = await prisma.decisionPeriod.findUnique({ where: { id } });
  if (!period) {
    return apiError("NOT_FOUND", "Periode tidak ditemukan.", 404);
  }
  if (period.status === "LOCKED") {
    return apiError(
      "PERIOD_LOCKED",
      "Periode berstatus LOCKED permanen. Silakan clone ke periode baru untuk melakukan revisi.",
      403
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = SyncPeriodSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Payload sync tidak valid.", 400, parsed.error.flatten());
  }

  const { actorName, criteria, pairwise, vendors } = parsed.data;

  // Enforce unique criterion & vendor codes
  const critCodes = new Set(criteria.map((c) => c.code));
  if (critCodes.size !== criteria.length) {
    return apiError("DUPLICATE_CRITERION_CODE", "Kode kriteria harus unik.", 400);
  }
  const vendorCodes = new Set(vendors.map((v) => v.code));
  if (vendorCodes.size !== vendors.length) {
    return apiError("DUPLICATE_VENDOR_CODE", "Kode vendor harus unik.", 400);
  }

  // Server-side integrity recomputation via Isomorphic DSS Engine
  const evaluation = evaluateDss({
    criteria: criteria.map((c) => ({
      code: c.code,
      name: c.name,
      attributeType: "BENEFIT",
      sortOrder: c.sortOrder,
    })),
    pairwise,
    vendors: vendors.map((v) => ({
      code: v.code,
      name: v.name,
      dataType: v.dataType,
      picInfo: v.picInfo,
      scores: v.scores,
    })),
  });

  await prisma.$transaction(async (tx) => {
    // Clear existing normalized child rows and rebuild cleanly within single transaction
    await tx.ahpPairwise.deleteMany({ where: { periodId: id } });
    await tx.vendor.deleteMany({ where: { periodId: id } });
    await tx.criterion.deleteMany({ where: { periodId: id } });

    const critIdByCode = new Map<string, string>();
    for (const c of criteria) {
      const createdCrit = await tx.criterion.create({
        data: {
          periodId: id,
          code: c.code,
          name: c.name,
          attributeType: "BENEFIT",
          sortOrder: c.sortOrder,
          scaleRubric: c.scaleRubric,
          computedWeight: evaluation.ahp.weightsByCode[c.code] ?? 0,
        },
      });
      critIdByCode.set(c.code, createdCrit.id);
    }

    // Store upper-triangle pairwise pairs
    const sortedCrit = [...criteria].sort((a, b) => a.sortOrder - b.sortOrder);
    const pairMap = new Map<string, number>();
    for (const p of pairwise) {
      pairMap.set(`${p.rowCode}::${p.colCode}`, p.value);
    }

    for (let i = 0; i < sortedCrit.length; i++) {
      for (let j = i + 1; j < sortedCrit.length; j++) {
        const rCode = sortedCrit[i].code;
        const cCode = sortedCrit[j].code;
        const val =
          pairMap.get(`${rCode}::${cCode}`) ??
          (pairMap.get(`${cCode}::${rCode}`)
            ? 1 / pairMap.get(`${cCode}::${rCode}`)!
            : 1);

        await tx.ahpPairwise.create({
          data: {
            periodId: id,
            rowCriterionId: critIdByCode.get(rCode)!,
            colCriterionId: critIdByCode.get(cCode)!,
            saatyValue: val,
            isUpperTri: true,
          },
        });
      }
    }

    await tx.ahpSummary.upsert({
      where: { periodId: id },
      update: {
        criteriaCount: evaluation.ahp.criteriaCount,
        lambdaMax: evaluation.ahp.lambdaMax,
        ci: evaluation.ahp.ci,
        ri: evaluation.ahp.ri,
        cr: evaluation.ahp.cr,
        isConsistent: evaluation.ahp.isConsistent,
      },
      create: {
        periodId: id,
        criteriaCount: evaluation.ahp.criteriaCount,
        lambdaMax: evaluation.ahp.lambdaMax,
        ci: evaluation.ahp.ci,
        ri: evaluation.ahp.ri,
        cr: evaluation.ahp.cr,
        isConsistent: evaluation.ahp.isConsistent,
      },
    });

    for (const v of vendors) {
      const tRank = evaluation.topsis.byVendorCode[v.code];
      const sRank = evaluation.saw.byVendorCode[v.code];
      const createdVendor = await tx.vendor.create({
        data: {
          periodId: id,
          code: v.code,
          name: v.name,
          dataType: v.dataType,
          picInfo: v.picInfo ?? null,
          topsisScore: tRank?.score ?? null,
          topsisRank: tRank?.rank ?? null,
          sawScore: sRank?.score ?? null,
          sawRank: sRank?.rank ?? null,
        },
      });

      await tx.vendorScore.createMany({
        data: criteria.map((c) => ({
          vendorId: createdVendor.id,
          criterionId: critIdByCode.get(c.code)!,
          rawScore: v.scores[c.code] ?? 1,
        })),
      });
    }

    await tx.decisionPeriod.update({
      where: { id },
      data: { updatedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        periodId: id,
        action: "BATCH_SYNC",
        actorName: actorName || auth.actorName,
        detail: {
          criteriaCount: criteria.length,
          vendorCount: vendors.length,
          cr: evaluation.ahp.cr,
          isConsistent: evaluation.ahp.isConsistent,
        },
      },
    });
  });

  return apiSuccess({
    periodId: id,
    syncedAt: new Date().toISOString(),
    ahp: {
      cr: evaluation.ahp.cr,
      isConsistent: evaluation.ahp.isConsistent,
      weightsByCode: evaluation.ahp.weightsByCode,
    },
    vendorCount: vendors.length,
  });
}
