import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { checkRateLimit } from '@/lib/api/rate-limit';
import { testGeminiConnection } from '@/lib/models/adapters';

const testSchema = z.object({
  provider: z.literal('gemini').default('gemini'),
  ephemeralApiKey: z.string().min(8).max(300),
});

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    if (!authHeader.startsWith('Bearer ') || authHeader.length < 20) {
      return apiError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const rl = checkRateLimit(`test-key:${authHeader.slice(7, 24)}`, 10, 60_000);
    if (!rl.allowed) {
      return apiError('Too many test requests.', 429, 'RATE_LIMITED');
    }

    const body = await request.json();
    const parsed = testSchema.parse(body);
    const result = await testGeminiConnection(parsed.ephemeralApiKey);

    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
