import { NextResponse } from 'next/server';

export function apiError(message: string, status: number, code?: string) {
  return NextResponse.json({ success: false, error: message, ...(code ? { code } : {}) }, { status });
}

export function serverError(error: unknown, fallback = 'Internal server error') {
  console.error(error);
  return apiError(fallback, 500, 'INTERNAL_ERROR');
}