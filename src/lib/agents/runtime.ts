import { getRegisteredSkill } from '@/lib/agents/skills';
import type {
  AgentDefinition,
  DocumentCardData,
  ExecutionStage,
  ProviderId,
  ResearchPaper,
  ResearchReport,
  TokenUsageSummary,
} from '@/types/domain';

export interface AgentExecutionInput {
  uid: string;
  userRole: 'user' | 'admin';
  agent: AgentDefinition;
  prompt: string;
  resultCount?: number;
  providerOverride?: ProviderId;
  modelIdOverride?: string;
  ephemeralApiKey?: string;
}

export interface AgentExecutionResult {
  reply: string;
  stages: ExecutionStage[];
  report?: ResearchReport;
  markdownContent?: string;
  documentCardData?: Omit<DocumentCardData, 'documentId'>;
  sources?: ResearchPaper[];
  usage?: TokenUsageSummary;
}

export async function executeAgent(
  input: AgentExecutionInput
): Promise<AgentExecutionResult> {
  const { agent, uid, userRole, prompt } = input;

  // 1. Validate lifecycle state & authorization
  if (agent.status === 'paused' || agent.status === 'disabled') {
    throw new Error(`Agent "${agent.name}" is currently ${agent.status}.`);
  }
  if (
    agent.visibility === 'private' &&
    agent.ownerId !== uid &&
    agent.ownerId !== 'system'
  ) {
    throw new Error('Forbidden: You do not have access to this private agent.');
  }
  if (!agent.authorization.allowedRoles.includes(userRole)) {
    throw new Error('Forbidden: Your role is not authorized to invoke this agent.');
  }

  const provider = input.providerOverride || agent.model.provider;
  const modelId = input.modelIdOverride || agent.model.modelId;

  const ctx = {
    uid,
    agentId: agent.id,
    provider,
    modelId,
    ephemeralApiKey: input.ephemeralApiKey,
  };

  // 2. Research skill pipeline (driven by agent's configured skills, not hardcoded by agent ID)
  if (
    agent.skills.includes('academic_paper_search') &&
    agent.skills.includes('research_report_synthesis')
  ) {
    const stages: ExecutionStage[] = [
      { id: 'understand', label: 'Understanding topic', status: 'completed' },
      { id: 'search', label: 'Searching research sources', status: 'running' },
      { id: 'select', label: 'Selecting important papers', status: 'pending' },
      { id: 'analyze', label: 'Analyzing selected papers', status: 'pending' },
      { id: 'report', label: 'Generating report', status: 'pending' },
    ];

    const searchSkill = getRegisteredSkill('academic_paper_search');
    const synthSkill = getRegisteredSkill('research_report_synthesis');
    if (!searchSkill || !synthSkill) {
      throw new Error('Required research skills are not registered.');
    }

    const searchOut = (await searchSkill.execute(
      { query: prompt, resultCount: input.resultCount ?? 8 },
      ctx
    )) as {
      keywords: string[];
      totalCandidates: number;
      selectedPapers: ResearchPaper[];
    };

    stages[1]!.status = 'completed';
    stages[1]!.detail = `Evaluated ${searchOut.totalCandidates} deduplicated works`;
    stages[2]!.status = 'completed';
    stages[2]!.detail = `Selected ${searchOut.selectedPapers.length} key papers`;
    stages[3]!.status = 'running';

    const synthOut = (await synthSkill.execute(
      {
        query: prompt,
        keywords: searchOut.keywords,
        papers: searchOut.selectedPapers,
      },
      ctx
    )) as { report: ResearchReport; markdown: string };

    stages[3]!.status = 'completed';
    stages[4]!.status = 'completed';

    const summaryReply = [
      `### ${synthOut.report.title}`,
      '',
      synthOut.report.executiveSummary,
      '',
      `**Selected ${synthOut.report.selectedPapers.length} Verified Papers** (click **Open Document** below to read the full report, inspect citations, or export PDF).`,
    ].join('\n');

    return {
      reply: summaryReply,
      stages,
      report: synthOut.report,
      markdownContent: synthOut.markdown,
      sources: synthOut.report.selectedPapers,
      documentCardData: {
        title: synthOut.report.title,
        paperCount: synthOut.report.selectedPapers.length,
        summary: synthOut.report.executiveSummary,
        findingsPreview: synthOut.report.selectedPapers
          .slice(0, 3)
          .map((p) => `${p.title} (${p.year})`),
        gapsPreview: synthOut.report.researchGaps.slice(0, 2),
        format: 'markdown_pdf',
        createdAt: Date.now(),
      },
    };
  }

  // 3. General conversational skill pipeline
  const chatSkill = getRegisteredSkill('general_assistant_response');
  if (!chatSkill) {
    throw new Error('No executable skill configured for this agent.');
  }

  const out = (await chatSkill.execute(
    { prompt, systemInstructions: agent.systemInstructions },
    ctx
  )) as { reply: string; usage?: TokenUsageSummary };

  return {
    reply: out.reply,
    stages: [{ id: 'respond', label: 'Completed response', status: 'completed' }],
    usage: out.usage,
  };
}
