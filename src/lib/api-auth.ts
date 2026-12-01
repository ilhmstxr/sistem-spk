import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "./prisma";

export interface AuthContext {
  authorized: boolean;
  actorName: string;
  isExternal: boolean;
  errorMessage?: string;
}

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

function isSameOriginBrowserRequest(req: NextRequest): boolean {
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite === "same-origin") {
    return true;
  }

  const host = req.headers.get("host");
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }

  if (referer && host) {
    try {
      const refererHost = new URL(referer).host;
      if (refererHost === host) return true;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Validates x-api-key against MySQL ApiKey table for external consumers,
 * while automatically authorizing same-origin internal browser requests.
 */
export async function authorizeApiRequest(req: NextRequest): Promise<AuthContext> {
  const apiKeyHeader = req.headers.get("x-api-key")?.trim();

  if (apiKeyHeader) {
    const keyHash = hashApiKey(apiKeyHeader);
    const record = await prisma.apiKey.findUnique({
      where: { keyHash },
      select: { id: true, clientName: true, isActive: true },
    });

    if (!record || !record.isActive) {
      return {
        authorized: false,
        actorName: "Unauthorized",
        isExternal: true,
        errorMessage: "Header x-api-key tidak valid atau sudah dinonaktifkan.",
      };
    }

    // Update lastUsedAt asynchronously without blocking response
    prisma.apiKey
      .update({
        where: { id: record.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});

    return {
      authorized: true,
      actorName: record.clientName,
      isExternal: true,
    };
  }

  if (isSameOriginBrowserRequest(req)) {
    return {
      authorized: true,
      actorName: "Procurement Web Client",
      isExternal: false,
    };
  }

  return {
    authorized: false,
    actorName: "Anonymous",
    isExternal: true,
    errorMessage:
      "Akses eksternal wajib menyertakan header x-api-key yang valid.",
  };
}
