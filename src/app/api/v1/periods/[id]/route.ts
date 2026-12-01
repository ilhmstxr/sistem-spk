import type { NextRequest } from "next/server";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { UpdatePeriodSchema } from "@/lib/schemas/dss.schemas";

export async function PATCH(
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
      "Periode sudah LOCKED permanen dan tidak dapat diubah.",
      403
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdatePeriodSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Payload tidak valid.", 400, parsed.error.flatten());
  }

  const updated = await prisma.decisionPeriod.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
    },
  });

  return apiSuccess({
    id: updated.id,
    code: updated.code,
    title: updated.title,
    description: updated.description,
    status: updated.status,
  });
}

export async function DELETE(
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
      "Periode yang sudah LOCKED permanen tidak dapat dihapus.",
      403
    );
  }

  await prisma.decisionPeriod.delete({ where: { id } });
  return apiSuccess({ deletedId: id });
}
