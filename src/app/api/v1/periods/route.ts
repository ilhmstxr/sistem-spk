import type { NextRequest } from "next/server";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { CreatePeriodSchema } from "@/lib/schemas/dss.schemas";
import { NEOSTARINDO_CRITERIA } from "@/core/dss-engine/neostarindo-dataset";

export async function GET(req: NextRequest) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const periods = await prisma.decisionPeriod.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      ahpSummary: true,
      _count: {
        select: { criteria: true, vendors: true },
      },
    },
  });

  const data = periods.map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
    description: p.description,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    criteriaCount: p._count.criteria,
    vendorCount: p._count.vendors,
    cr: p.ahpSummary ? Number(p.ahpSummary.cr) : null,
    isConsistent: p.ahpSummary ? p.ahpSummary.isConsistent : null,
  }));

  return apiSuccess(data);
}

export async function POST(req: NextRequest) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const body = await req.json().catch(() => null);
  const parsed = CreatePeriodSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Payload tidak valid.", 400, parsed.error.flatten());
  }

  const { code, title, description, cloneFromPeriodId, actorName } = parsed.data;

  const existing = await prisma.decisionPeriod.findUnique({ where: { code } });
  if (existing) {
    return apiError("DUPLICATE_CODE", `Kode periode '${code}' sudah digunakan.`, 409);
  }

  if (cloneFromPeriodId) {
    const source = await prisma.decisionPeriod.findUnique({
      where: { id: cloneFromPeriodId },
      include: {
        criteria: { orderBy: { sortOrder: "asc" } },
        pairwise: true,
        ahpSummary: true,
        vendors: {
          include: { scores: true },
        },
      },
    });

    if (!source) {
      return apiError("NOT_FOUND", "Periode sumber clone tidak ditemukan.", 404);
    }

    const created = await prisma.$transaction(async (tx) => {
      const newPeriod = await tx.decisionPeriod.create({
        data: {
          code,
          title,
          description: description ?? source.description,
          status: "DRAFT",
        },
      });

      const critIdMap = new Map<string, string>();
      for (const c of source.criteria) {
        const nc = await tx.criterion.create({
          data: {
            periodId: newPeriod.id,
            code: c.code,
            name: c.name,
            attributeType: "BENEFIT",
            sortOrder: c.sortOrder,
            scaleRubric: c.scaleRubric ?? {},
            computedWeight: c.computedWeight,
          },
        });
        critIdMap.set(c.id, nc.id);
      }

      for (const p of source.pairwise) {
        const newRow = critIdMap.get(p.rowCriterionId);
        const newCol = critIdMap.get(p.colCriterionId);
        if (newRow && newCol) {
          await tx.ahpPairwise.create({
            data: {
              periodId: newPeriod.id,
              rowCriterionId: newRow,
              colCriterionId: newCol,
              saatyValue: p.saatyValue,
              isUpperTri: p.isUpperTri,
            },
          });
        }
      }

      if (source.ahpSummary) {
        await tx.ahpSummary.create({
          data: {
            periodId: newPeriod.id,
            criteriaCount: source.ahpSummary.criteriaCount,
            lambdaMax: source.ahpSummary.lambdaMax,
            ci: source.ahpSummary.ci,
            ri: source.ahpSummary.ri,
            cr: source.ahpSummary.cr,
            isConsistent: source.ahpSummary.isConsistent,
          },
        });
      }

      for (const v of source.vendors) {
        const nv = await tx.vendor.create({
          data: {
            periodId: newPeriod.id,
            code: v.code,
            name: v.name,
            dataType: v.dataType,
            picInfo: v.picInfo,
            topsisScore: v.topsisScore,
            topsisRank: v.topsisRank,
            sawScore: v.sawScore,
            sawRank: v.sawRank,
          },
        });

        if (v.scores.length > 0) {
          await tx.vendorScore.createMany({
            data: v.scores
              .map((s) => {
                const mappedCrit = critIdMap.get(s.criterionId);
                return mappedCrit
                  ? {
                      vendorId: nv.id,
                      criterionId: mappedCrit,
                      rawScore: s.rawScore,
                    }
                  : null;
              })
              .filter((x): x is NonNullable<typeof x> => x !== null),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          periodId: newPeriod.id,
          action: "CREATE_PERIOD",
          actorName: actorName || auth.actorName,
          detail: { clonedFrom: source.code },
        },
      });

      return newPeriod;
    });

    return apiSuccess({ id: created.id, code: created.code, title: created.title, status: created.status }, 201);
  }

  // Blank period initialized with standard 7 criteria (weights equal, pairwise = 1)
  const created = await prisma.$transaction(async (tx) => {
    const newPeriod = await tx.decisionPeriod.create({
      data: {
        code,
        title,
        description: description ?? null,
        status: "DRAFT",
      },
    });

    const critIds: string[] = [];
    const equalWeight = 1 / NEOSTARINDO_CRITERIA.length;
    for (const c of NEOSTARINDO_CRITERIA) {
      const nc = await tx.criterion.create({
        data: {
          periodId: newPeriod.id,
          code: c.code,
          name: c.name,
          attributeType: "BENEFIT",
          sortOrder: c.sortOrder,
          scaleRubric: c.scaleRubric,
          computedWeight: equalWeight,
        },
      });
      critIds.push(nc.id);
    }

    for (let i = 0; i < critIds.length; i++) {
      for (let j = i + 1; j < critIds.length; j++) {
        await tx.ahpPairwise.create({
          data: {
            periodId: newPeriod.id,
            rowCriterionId: critIds[i],
            colCriterionId: critIds[j],
            saatyValue: 1,
            isUpperTri: true,
          },
        });
      }
    }

    await tx.ahpSummary.create({
      data: {
        periodId: newPeriod.id,
        criteriaCount: critIds.length,
        lambdaMax: critIds.length,
        ci: 0,
        ri: 1.32,
        cr: 0,
        isConsistent: true,
      },
    });

    await tx.auditLog.create({
      data: {
        periodId: newPeriod.id,
        action: "CREATE_PERIOD",
        actorName: actorName || auth.actorName,
        detail: { mode: "blank_with_default_criteria" },
      },
    });

    return newPeriod;
  });

  return apiSuccess({ id: created.id, code: created.code, title: created.title, status: created.status }, 201);
}
