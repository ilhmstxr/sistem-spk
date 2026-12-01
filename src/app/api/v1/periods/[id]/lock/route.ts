import type { NextRequest } from "next/server";
import { calculateAhp } from "@/core/dss-engine";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { LockPeriodSchema } from "@/lib/schemas/dss.schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = LockPeriodSchema.safeParse(body);
  const actorName = parsed.success ? parsed.data.actorName : auth.actorName;

  const period = await prisma.decisionPeriod.findUnique({
    where: { id },
    include: {
      criteria: { orderBy: { sortOrder: "asc" } },
      pairwise: {
        where: { isUpperTri: true },
        include: {
          rowCriterion: { select: { code: true } },
          colCriterion: { select: { code: true } },
        },
      },
      vendors: true,
    },
  });

  if (!period) {
    return apiError("NOT_FOUND", "Periode tidak ditemukan.", 404);
  }
  if (period.status === "LOCKED") {
    return apiError("ALREADY_LOCKED", "Periode ini sudah berstatus LOCKED permanen.", 409);
  }
  if (period.criteria.length < 2 || period.vendors.length === 0) {
    return apiError(
      "INCOMPLETE_DATA",
      "Periode harus memiliki minimal 2 kriteria dan minimal 1 vendor sebelum dikunci.",
      422
    );
  }

  let crVal = 0;
  if (period.weightMode === "CUSTOM") {
    const sumWeights = period.criteria.reduce(
      (acc, c) => acc + (c.computedWeight ? Number(c.computedWeight) : 0),
      0
    );
    if (Math.abs(sumWeights - 1) > 0.005) {
      return apiError(
        "INVALID_CUSTOM_WEIGHTS",
        `Total bobot custom (${(sumWeights * 100).toFixed(2)}%) harus sama dengan 100%.`,
        422
      );
    }
  } else {
    const ahp = calculateAhp(
      period.criteria.map((c) => ({
        code: c.code,
        name: c.name,
        attributeType: c.attributeType,
        sortOrder: c.sortOrder,
      })),
      period.pairwise.map((p) => ({
        rowCode: p.rowCriterion.code,
        colCode: p.colCriterion.code,
        value: Number(p.saatyValue),
      }))
    );
    crVal = ahp.cr;
    if (!ahp.isConsistent) {
      return apiError(
        "INCONSISTENT_AHP",
        `Tidak dapat mengunci periode karena Rasio Konsistensi CR = ${ahp.cr.toFixed(6)} (> 0,10).`,
        422,
        { cr: ahp.cr, threshold: 0.1 }
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.decisionPeriod.update({
      where: { id },
      data: { status: "LOCKED", weightsConfirmed: true },
    });

    await tx.auditLog.create({
      data: {
        periodId: id,
        action: "LOCK_PERIOD",
        actorName: actorName || auth.actorName,
        detail: {
          weightMode: period.weightMode,
          cr: crVal,
          permanent: true,
        },
      },
    });
  });

  return apiSuccess({
    id: period.id,
    code: period.code,
    status: "LOCKED",
    weightMode: period.weightMode,
    cr: crVal,
    lockedAt: new Date().toISOString(),
  });
}
