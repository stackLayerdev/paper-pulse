import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '@/lib/firebase/admin';
import {
  DriveDisconnectedError,
  DriveDuplicateFileError,
  DriveUploadError,
} from '@/lib/google/drive';
import { DriveOAuthExchangeError, DriveRevokedError } from '@/lib/google/oauth';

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
  if (err instanceof NotFoundError) {
    return apiError(err.message, 404, 'NOT_FOUND');
  }
  if (err instanceof ServiceUnavailableError) {
    return apiError(err.message, 503, 'SERVICE_UNAVAILABLE');
  }
  if (err instanceof DriveDuplicateFileError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          existingFileId: err.existingFileId,
          existingWebViewLink: err.existingWebViewLink,
        },
      },
      { status: 409 }
    );
  }
  if (err instanceof DriveDisconnectedError || err instanceof DriveRevokedError) {
    return apiError(err.message, 401, 'DRIVE_DISCONNECTED');
  }
  if (err instanceof DriveOAuthExchangeError) {
    return apiError(err.message, 400, err.code);
  }
  if (err instanceof DriveUploadError) {
    return apiError(err.message, err.status, 'DRIVE_UPLOAD_FAILED');
  }
  if (err instanceof ZodError) {
    return apiError(
      err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; '),
      400,
      'VALIDATION_ERROR'
    );
  }
  const message =
    err instanceof Error ? err.message : 'An unexpected server error occurred.';
  return apiError(message, 500, 'INTERNAL_ERROR');
}
