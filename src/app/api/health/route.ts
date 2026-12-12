import { apiSuccess } from '@/lib/api/http';
import { validateStartupConfig } from '@/lib/env';
import { isBotBuilderEnabled } from '@/lib/flags';
import { siteConfig } from '@/config/site';

export const runtime = 'nodejs';

export async function GET() {
  const startup = validateStartupConfig();
  return apiSuccess({
    name: siteConfig.name,
    status: 'healthy',
    configured: startup.ok,
    features: {
      botBuilder: isBotBuilderEnabled(),
    },
    timestamp: new Date().toISOString(),
  });
}
