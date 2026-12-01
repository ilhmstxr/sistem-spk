import { NextResponse, type NextRequest } from "next/server";

function getCorsHeaders(req: NextRequest): Record<string, string> {
  const allowedOriginsEnv = process.env.ALLOWED_ORIGINS?.trim() || "*";
  const requestOrigin = req.headers.get("origin");

  let allowOrigin = "*";
  if (allowedOriginsEnv !== "*") {
    const allowedList = allowedOriginsEnv.split(",").map((s) => s.trim());
    if (requestOrigin && allowedList.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    } else {
      allowOrigin = allowedList[0] || "*";
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
    "Access-Control-Max-Age": "86400",
  };
}

export function middleware(req: NextRequest) {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  const response = NextResponse.next();
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
