import { NextResponse } from 'next/server';

const OPENAPI_SPEC = {
  openapi: '3.1.0',
  info: {
    title: 'PaperPulse Public API',
    version: '1.0.0',
    description:
      'Authenticated REST API for PaperPulse multi-agent execution, agent discovery, and health monitoring.',
  },
  servers: [
    {
      url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      description: 'Active Environment',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'Firebase ID Token',
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        summary: 'Service health and configuration status',
        responses: {
          '200': { description: 'Service is healthy' },
        },
      },
    },
    '/api/agents': {
      get: {
        summary: 'List published system agents',
        responses: {
          '200': { description: 'Array of available agents and hashtags' },
        },
      },
    },
    '/api/agents/execute': {
      post: {
        summary: 'Execute an agent via unified runtime',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['prompt'],
                properties: {
                  agentIdOrHashtag: { type: 'string', example: 'research' },
                  prompt: {
                    type: 'string',
                    example: '#research Find major papers on retrieval-augmented generation',
                  },
                  resultCount: { type: 'integer', minimum: 1, maximum: 15, default: 8 },
                  provider: {
                    type: 'string',
                    enum: ['builtin', 'openai', 'anthropic', 'gemini'],
                  },
                  modelId: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Agent execution result and optional research report' },
          '401': { description: 'Missing or invalid Firebase ID token' },
          '429': { description: 'Rate limit exceeded' },
        },
      },
    },
    '/api/providers/test': {
      post: {
        summary: 'Test an ephemeral session API key without storing it',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Connectivity verification result' },
          '401': { description: 'Authentication required' },
        },
      },
    },
  },
};

export async function GET() {
  return NextResponse.json(OPENAPI_SPEC);
}
