import { z } from 'zod';
import { apiError, apiSuccess, handleApiError } from '@/lib/api/http';
import { buildAgentFromSpecification } from '@/lib/agents/builder';
import { isAdminEmail, isFeatureEnabled } from '@/lib/feature-flags';
import {
  hasFirebaseAdminCredentials,
  requireAuthenticatedCaller,
} from '@/lib/firebase/admin';

const builderSchema = z.object({
  prompt: z.string().min(10).max(2000),
  name: z.string().min(2).max(64).optional(),
  hashtag: z.string().min(2).max(24).optional(),
});

export async function POST(request: Request) {
  try {
    if (!hasFirebaseAdminCredentials()) {
      return apiError(
        'Builder endpoint requires server-side Firebase Admin verification.',
        403,
        'FORBIDDEN'
      );
    }

    const caller = await requireAuthenticatedCaller(request);
    const isAdmin = isAdminEmail(caller.email);

    if (!isFeatureEnabled('public_agent_builder', { isAdmin })) {
      return apiError(
        'The conversational Agent Builder is restricted to administrators in Version 1.0.',
        403,
        'FORBIDDEN'
      );
    }

    const body = await request.json();
    const parsed = builderSchema.parse(body);

    const result = buildAgentFromSpecification({
      prompt: parsed.prompt,
      ownerId: caller.uid,
      visibility: 'private',
      overrideName: parsed.name,
      overrideHashtag: parsed.hashtag,
    });

    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
