import { apiSuccess, handleApiError } from '@/lib/api/http';
import { listSystemAgents } from '@/lib/agents/registry';
import { getActiveReleaseVersion } from '@/lib/feature-flags';

export async function GET() {
  try {
    const agents = listSystemAgents().map((a) => ({
      id: a.id,
      hashtag: a.hashtag,
      name: a.name,
      description: a.description,
      icon: a.icon,
      type: a.type,
      skills: a.skills,
      status: a.status,
      version: a.version,
    }));
    return apiSuccess({
      releaseVersion: getActiveReleaseVersion(),
      agents,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
