import { apiSuccess } from '@/lib/api/http';
import { validateStartupConfig } from '@/lib/env';
import { getActiveReleaseVersion } from '@/lib/feature-flags';

export async function GET() {
  const startup = validateStartupConfig();
  return apiSuccess({
    status: 'healthy',
    version: getActiveReleaseVersion(),
    firebaseClientConfigured: startup.ok,
    timestamp: new Date().toISOString(),
  });
}
