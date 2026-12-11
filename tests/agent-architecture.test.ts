import { describe, it, expect } from 'vitest';
import {
  buildAgentFromSpecification,
  validateAgentDefinition,
} from '@/lib/agents/builder';
import {
  extractHashtagFromMessage,
  listSystemAgents,
  resolveAgent,
} from '@/lib/agents/registry';
import { isAdminEmail, isFeatureEnabled } from '@/lib/feature-flags';
import { POST as executePost } from '@/app/api/agents/execute/route';
import { POST as builderPost } from '@/app/api/builder/route';

describe('Unified Agent Architecture & Builder', () => {
  it('resolves #research and #assistant through the unified registry', () => {
    const agents = listSystemAgents();
    expect(agents.length).toBeGreaterThanOrEqual(2);
    const research = resolveAgent('#research');
    const assistant = resolveAgent('assistant');
    expect(research?.id).toBe('research-agent-v1');
    expect(research?.skills).toContain('academic_paper_search');
    expect(assistant?.id).toBe('general-assistant-v1');
  });

  it('extracts hashtags from user chat messages', () => {
    expect(extractHashtagFromMessage('#research Find RAG papers')).toBe('research');
    expect(extractHashtagFromMessage('Please ask #assistant to summarize')).toBe('assistant');
    expect(extractHashtagFromMessage('No hashtag here')).toBeNull();
  });

  it('builds and validates a custom agent specification via the Builder', () => {
    const result = buildAgentFromSpecification({
      prompt: 'Create a research agent that finds recent transformer efficiency papers.',
      ownerId: 'user-123',
      overrideName: 'Transformer Watcher',
    });
    expect(result.validationErrors).toEqual([]);
    expect(result.agent.hashtag).toBe('transformer-watcher');
    expect(result.agent.skills).toContain('academic_paper_search');
    const check = validateAgentDefinition(result.agent);
    expect(check.valid).toBe(true);
  });

  it('rejects unknown skills in agent validation', () => {
    const built = buildAgentFromSpecification({
      prompt: 'General helper agent for Q&A',
      ownerId: 'user-123',
    });
    const invalid = { ...built.agent, skills: ['nonexistent_evil_skill'] };
    const check = validateAgentDefinition(invalid);
    expect(check.valid).toBe(false);
    expect(check.errors.some((e) => e.includes('Unknown skill ID'))).toBe(true);
  });

  it('enforces v1.0 admin-only restriction on Agent Builder', () => {
    expect(isFeatureEnabled('public_agent_builder', { isAdmin: false, version: '1.0' })).toBe(
      false
    );
    expect(isFeatureEnabled('public_agent_builder', { isAdmin: true, version: '1.0' })).toBe(
      true
    );
    expect(isFeatureEnabled('public_agent_builder', { isAdmin: false, version: '2.0' })).toBe(
      true
    );
    expect(isAdminEmail('')).toBe(false);
  });

  it('blocks unauthenticated calls to /api/agents/execute with 401', async () => {
    const req = new Request('http://localhost:3000/api/agents/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '#research test' }),
    });
    const res = await executePost(req);
    expect(res.status).toBe(401);
  });

  it('blocks ordinary/unconfigured calls to /api/builder with 403', async () => {
    const req = new Request('http://localhost:3000/api/builder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Create a custom agent for news' }),
    });
    const res = await builderPost(req);
    expect(res.status).toBe(403);
  });
});
