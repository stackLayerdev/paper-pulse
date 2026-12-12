import { NextResponse } from 'next/server';
import { siteConfig } from '@/config/site';

export async function GET() {
  return NextResponse.json({
    openapi: '3.1.0',
    info: {
      title: `${siteConfig.name} API`,
      version: '1.0.0',
      description: 'Authenticated REST API for PaperPilot daily research agents.',
    },
    servers: [{ url: siteConfig.url }],
    paths: {
      '/api/health': {
        get: {
          summary: 'Service health check',
          responses: { '200': { description: 'Healthy' } },
        },
      },
    },
  });
}
