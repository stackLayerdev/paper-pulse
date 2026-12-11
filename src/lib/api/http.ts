import { NextResponse } from 'next/server';
import {
  ForbiddenError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '@/lib/firebase/admin';
import { ZodError } from 'zod';

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function apiError(message: string, status = 400, code = 'BAD_REQUEST') {
  return NextResponse.json(
    { ok: false, error: { code, message } },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return apiError(err.message, 401, 'UNAUTHORIZED');
  }
  if (err instanceof ForbiddenError) {
    return apiError(err.message, 403, 'FORBIDDEN');
  }
  if (err instanceof ServiceUnavailableError) {
    return apiError(err.message, 503, 'SERVICE_UNAVAILABLE');
  }
  if (err instanceof ZodError) {
    return apiError(
      err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      400,
      'VALIDATION_ERROR'
    );
  }
  const message =
    err instanceof Error ? err.message : 'An unexpected server error occurred.';
  return apiError(message, 500, 'INTERNAL_ERROR');
}
