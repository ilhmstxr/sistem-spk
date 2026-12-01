import { NextResponse } from "next/server";

export interface ApiSuccessEnvelope<T> {
  success: true;
  timestamp: string;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  timestamp: string;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function apiSuccess<T>(data: T, status = 200): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json(
    {
      success: true,
      timestamp: new Date().toISOString(),
      data,
    },
    { status }
  );
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(
    {
      success: false,
      timestamp: new Date().toISOString(),
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}
