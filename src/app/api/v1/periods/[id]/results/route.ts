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
      criteria: { orderBy: { sortOrder: "asc" } },
      ahpSummary: true,
      vendors: {
        orderBy: [{ topsisRank: "asc" }, { code: "asc" }],
      },
    },
  });

  if (!period) {
    return apiError("NOT_FOUND", "Periode tidak ditemukan.", 404);
  }

  return apiSuccess({
    period: {
      id: period.id,
      code: period.code,
      title: period.title,
      status: period.status,
      weightMode: period.weightMode,
      weightsConfirmed: period.weightsConfirmed,
      updatedAt: period.updatedAt.toISOString(),
    },
    ahp: {
      weightMode: period.weightMode,
      criteriaCount: period.ahpSummary?.criteriaCount ?? period.criteria.length,
      lambdaMax: period.ahpSummary ? Number(period.ahpSummary.lambdaMax) : null,
      ci: period.ahpSummary ? Number(period.ahpSummary.ci) : null,
      ri: period.ahpSummary ? Number(period.ahpSummary.ri) : null,
      cr: period.ahpSummary ? Number(period.ahpSummary.cr) : null,
      isConsistent: period.ahpSummary?.isConsistent ?? null,
      weights: period.criteria.map((c) => ({
        code: c.code,
        name: c.name,
        attributeType: c.attributeType,
        weight: c.computedWeight ? Number(c.computedWeight) : 0,
      })),
    },
    rankings: period.vendors.map((v) => ({
      code: v.code,
      name: v.name,
      dataType: v.dataType,
      picInfo: v.picInfo,
      topsisScore: v.topsisScore ? Number(v.topsisScore) : null,
      topsisRank: v.topsisRank,
      sawScore: v.sawScore ? Number(v.sawScore) : null,
      sawRank: v.sawRank,
    })),
  });
}
