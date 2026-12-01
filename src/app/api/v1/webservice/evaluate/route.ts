import type { NextRequest } from "next/server";
import { evaluateDss } from "@/core/dss-engine";
import { authorizeApiRequest } from "@/lib/api-auth";
import { apiError, apiSuccess } from "@/lib/api-response";
import { StatelessEvaluateSchema } from "@/lib/schemas/dss.schemas";

export async function POST(req: NextRequest) {
  const auth = await authorizeApiRequest(req);
  if (!auth.authorized) {
    return apiError("UNAUTHORIZED", auth.errorMessage || "Unauthorized", 401);
  }

  const body = await req.json().catch(() => null);
  const parsed = StatelessEvaluateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "Payload webservice tidak valid (pastikan skor vendor berada di rentang 1-5).",
      400,
      parsed.error.flatten()
    );
  }

  const { criteria, ahpMatrix, vendors } = parsed.data;

  // Validate 2D matrix dimension if 2D matrix is provided
  if (Array.isArray(ahpMatrix) && ahpMatrix.length > 0 && Array.isArray(ahpMatrix[0])) {
    const matrix2D = ahpMatrix as number[][];
    if (matrix2D.length !== criteria.length) {
      return apiError(
        "INVALID_MATRIX_DIMENSION",
        `Matriks AHP 2D harus berukuran ${criteria.length}x${criteria.length}.`,
        400
      );
    }
    for (const row of matrix2D) {
      if (row.length !== criteria.length) {
        return apiError(
          "INVALID_MATRIX_DIMENSION",
          `Setiap baris matriks AHP 2D harus memiliki ${criteria.length} kolom.`,
          400
        );
      }
    }
  }

  // Ensure every vendor has scores 1..5 for every criterion
  for (const v of vendors) {
    for (const c of criteria) {
      const score = v.scores[c.code];
      if (score === undefined || score < 1 || score > 5) {
        return apiError(
          "INVALID_VENDOR_SCORE",
          `Vendor '${v.code}' wajib memiliki skor antara 1 sampai 5 untuk kriteria '${c.code}'.`,
          400
        );
      }
    }
  }

  const result = evaluateDss({
    criteria: criteria.map((c, idx) => ({
      code: c.code,
      name: c.name,
      attributeType: c.attributeType,
      sortOrder: c.sortOrder ?? idx + 1,
    })),
    pairwise: ahpMatrix,
    vendors: vendors.map((v) => ({
      code: v.code,
      name: v.name,
      dataType: v.dataType,
      picInfo: v.picInfo,
      scores: v.scores,
    })),
  });

  // Always return 200 OK even if CR > 0.10, with isConsistent: false + warning flag
  return apiSuccess(result);
}
