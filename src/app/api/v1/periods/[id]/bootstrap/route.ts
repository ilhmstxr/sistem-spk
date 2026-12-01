import type { NextRequest } from "next/server";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const { id } = await context.params;
  const period = await prisma.decisionPeriod.findUnique({
    where: { id },
    include: {
      criteria: {
        orderBy: { sortOrder: "asc" },
      },
      pairwise: {
        where: { isUpperTri: true },
        include: {
          rowCriterion: { select: { code: true } },
          colCriterion: { select: { code: true } },
        },
      },
      vendors: {
        orderBy: { code: "asc" },
        include: {
          scores: {
            include: {
              criterion: { select: { code: true } },
            },
          },
        },
      },
    },
  });

  if (!period) {
    return apiError("NOT_FOUND", "Periode tidak ditemukan.", 404);
  }

  const customWeights: Record<string, number> = {};
  for (const c of period.criteria) {
    customWeights[c.code] = c.computedWeight
      ? Number(c.computedWeight)
      : period.criteria.length > 0
      ? 1 / period.criteria.length
      : 0;
  }

  const payload = {
    period: {
      id: period.id,
      code: period.code,
      title: period.title,
      description: period.description,
      status: period.status,
      weightMode: (period.weightMode === "CUSTOM" ? "CUSTOM" : "AHP") as "AHP" | "CUSTOM",
      weightsConfirmed: period.weightsConfirmed,
      updatedAt: period.updatedAt.toISOString(),
    },
    customWeights,
    criteria: period.criteria.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      attributeType: c.attributeType,
      sortOrder: c.sortOrder,
      scaleRubric: (c.scaleRubric as Record<string, string>) || {},
    })),
    pairwise: period.pairwise.map((p) => ({
      rowCode: p.rowCriterion.code,
      colCode: p.colCriterion.code,
      value: Number(p.saatyValue),
    })),
    vendors: period.vendors.map((v) => {
      const scores: Record<string, number> = {};
      for (const s of v.scores) {
        scores[s.criterion.code] = Number(s.rawScore);
      }
      return {
        id: v.id,
        code: v.code,
        name: v.name,
        dataType: v.dataType,
        picInfo: v.picInfo,
        scores,
      };
    }),
  };

  return apiSuccess(payload);
}
