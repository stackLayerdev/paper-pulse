import { GoogleGenAI } from '@google/genai';
import { decryptSecret, type EncryptedPayload } from '@/lib/crypto/secrets';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';

export type GeminiErrorCode =
  | 'INVALID_KEY'
  | 'KEY_RESTRICTED'
  | 'QUOTA_EXCEEDED'
  | 'MODEL_NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'GEMINI_ERROR';

export interface ClassifiedGeminiError {
  code: GeminiErrorCode;
  status: number;
  message: string;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  const baseUrl = process.env.GEMINI_API_BASE_URL;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    ...(baseUrl ? { httpOptions: { baseUrl } } : {}),
  });
}

export async function getUserGeminiApiKey(uid: string): Promise<string> {
  const db = getAdminDb();
  const snap = await db.doc(`users/${uid}/secrets/gemini`).get();
  if (!snap.exists) {
    throw new NotFoundError('Gemini API key is not connected. Add your key in Settings.');
  }
  const payload = snap.data() as EncryptedPayload;
  return decryptSecret(payload, { aad: `${uid}:gemini` });
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key') ||
    statusProp === 401
  ) {
    return {
      code: 'INVALID_KEY',
      status: 400,
      message: 'Invalid Gemini API key. Check your key in Google AI Studio and try again.',
    };
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('api_key_service_blocked') ||
    lower.includes('referer') ||
    lower.includes('restricted') ||
    statusProp === 403
  ) {
    return {
      code: 'KEY_RESTRICTED',
      status: 403,
      message:
        'This Gemini API key is restricted or lacks permission for the Generative Language API.',
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    statusProp === 429
  ) {
    return {
      code: 'QUOTA_EXCEEDED',
      status: 429,
      message: 'Gemini quota exceeded or rate-limited. Check your Google AI Studio quota and retry.',
    };
  }

  if (lower.includes('not found') || lower.includes('is not supported') || statusProp === 404) {
    return {
      code: 'MODEL_NOT_FOUND',
      status: 404,
      message: 'Selected Gemini model was not found or is no longer available for this key.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('network') ||
    lower.includes('timeout')
  ) {
    return {
      code: 'NETWORK_ERROR',
      status: 502,
      message: 'Network error while reaching Google Gemini API. Please retry.',
    };
  }

  return {
    code: 'GEMINI_ERROR',
    status: 502,
    message: rawMessage || 'Gemini request failed.',
  };
}
