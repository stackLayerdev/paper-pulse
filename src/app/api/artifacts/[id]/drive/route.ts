import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { uploadArtifactToDrive } from '@/lib/google/drive';

export const runtime = 'nodejs';

const driveSaveSchema = z.object({
  format: z.enum(['gdoc', 'pdf', 'markdown']).optional(),
  mode: z.enum(['replace', 'copy']).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser(request);
    const { id } = await context.params;
    const body = driveSaveSchema.parse(await request.json().catch(() => ({})));
    const result = await uploadArtifactToDrive(user.uid, id, body);
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
