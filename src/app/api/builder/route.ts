import { apiError } from '@/lib/api/http';
import { isBotBuilderEnabled } from '@/lib/flags';

export const runtime = 'nodejs';

export async function GET() {
  if (!isBotBuilderEnabled()) {
    return apiError('Not found', 404, 'NOT_FOUND');
  }
  return apiError('Bot Builder API is reserved for V2.', 501, 'NOT_IMPLEMENTED');
}

export async function POST() {
  if (!isBotBuilderEnabled()) {
    return apiError('Not found', 404, 'NOT_FOUND');
  }
  return apiError('Bot Builder API is reserved for V2.', 501, 'NOT_IMPLEMENTED');
}
