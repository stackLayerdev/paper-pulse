import type { Content, Part } from '@google/genai';
import { getAdminDb } from '@/lib/firebase/admin';
import { classifyGeminiError, createGeminiClient, getUserGeminiApiKey } from '@/lib/gemini/client';
import {
  getTool,
  toGeminiFunctionDeclarations,
  type ToolContext,
  type ToolEventInput,
} from './registry';
import '@/lib/tools';
import type { RegisteredToolName } from './schema';
import type { AgentProfile, RunRecord, UserSettings } from '@/types/domain';
import type { FetchedPaper } from '@/lib/papers/arxiv';
import type { RankedPaper } from '@/lib/papers/ranking';
import type { PaperSummaryData, SummarizedPaperEntry } from '@/lib/reports/composer';
import { validatePaperLinks } from '@/lib/papers/links';
import { formatLocalDateKey } from '@/lib/scheduler/next-run';

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function createRunEventEmitter(uid: string, runId: string) {
  const db = getAdminDb();
  const eventsCol = db.collection(`users/${uid}/runs/${runId}/events`);
  return async (event: ToolEventInput) => {
    await eventsCol.add({
      ts: Date.now(),
      ...event,
    });
  };
}

export async function executeDailyDigestRun(params: {
  uid: string;
  agent: AgentProfile;
  settings: UserSettings;
  trigger: 'manual' | 'schedule';
  runId?: string;
}): Promise<{ runId: string; artifactId: string }> {
  const { uid, agent, settings, trigger } = params;
  const db = getAdminDb();
  const dateKey = formatLocalDateKey(new Date(), settings.digest.timezone || 'UTC');

  // Idempotency for scheduled runs: one digest per (uid, agentId, localDate)
  if (trigger === 'schedule') {
    const existing = await db
      .collection(`users/${uid}/runs`)
      .where('agentId', '==', agent.id)
      .where('trigger', '==', 'schedule')
      .where('dateKey', '==', dateKey)
      .limit(1)
      .get();
    if (!existing.empty) {
      const doc = existing.docs[0];
      const data = doc.data() as RunRecord & { artifactId?: string };
      return { runId: doc.id, artifactId: data.artifactId ?? '' };
    }
  }

  const runRef = params.runId
    ? db.doc(`users/${uid}/runs/${params.runId}`)
    : db.collection(`users/${uid}/runs`).doc();
  const runId = runRef.id;

  await runRef.set({
    agentId: agent.id,
    status: 'running',
    trigger,
    dateKey,
    startedAt: Date.now(),
    stats: { considered: 0, selected: 0, tokensIn: 0, tokensOut: 0 },
  });

  const emit = await createRunEventEmitter(uid, runId);
  const apiKey = await getUserGeminiApiKey(uid);
  const ai = createGeminiClient(apiKey);
  const model = agent.model.useUserDefault
    ? settings.gemini.selectedModel || 'models/gemini-2.5-flash'
    : agent.model.override || settings.gemini.selectedModel || 'models/gemini-2.5-flash';

  const ctx: ToolContext = { uid, runId, agentId: agent.id, model, ai, settings, emit };

  try {
    // Stage 1: Fetch papers
    const t0 = Date.now();
    await emit({ type: 'stage', stepId: 'fetch', name: 'Fetching new papers', status: 'running' });
    const fetchTool = getTool('fetch_new_papers')!;
    const { papers } = (await fetchTool.execute({}, ctx)) as { papers: FetchedPaper[] };
    await emit({
      type: 'stage',
      stepId: 'fetch',
      name: 'Fetching new papers',
      status: 'done',
      output: { count: papers.length },
      durationMs: Date.now() - t0,
    });

    // Stage 2: Extract keywords
    const t1 = Date.now();
    await emit({ type: 'stage', stepId: 'keywords', name: 'Extracting keywords', status: 'running' });
    const kwTool = getTool('extract_keywords')!;
    const { keywordsByPaper } = (await kwTool.execute({ papers }, ctx)) as {
      keywordsByPaper: Record<string, string[]>;
    };
    const papersWithKw = papers.map((p) => ({
      ...p,
      keywords: keywordsByPaper[p.arxivId] ?? [],
    }));
    await emit({
      type: 'stage',
      stepId: 'keywords',
      name: 'Extracting keywords',
      status: 'done',
      output: { papersTagged: papersWithKw.length },
      durationMs: Date.now() - t1,
    });

    // Stage 3: Rank papers
    const t2 = Date.now();
    await emit({ type: 'stage', stepId: 'rank', name: 'Ranking papers', status: 'running' });
    const rankTool = getTool('rank_papers')!;
    const { ranked } = (await rankTool.execute(
      { papers: papersWithKw, papersToRead: settings.digest.papersToRead },
      ctx,
    )) as { ranked: RankedPaper[] };

    const batch = db.batch();
    for (const p of ranked) {
      const pRef = db.doc(`users/${uid}/runs/${runId}/papers/${p.arxivId.replace(/\//g, '_')}`);
      batch.set(pRef, {
        arxivId: p.arxivId,
        title: p.title,
        authors: p.authors,
        abstract: p.abstract,
        categories: p.categories,
        keywords: p.keywords,
        score: p.score,
        scoreBreakdown: p.scoreBreakdown,
        selected: p.selected,
        reason: p.reason,
        readDepth: 'abstract-only',
        links: p.links,
      });
    }
    await batch.commit();

    const selectedPapers = ranked.filter((p) => p.selected);
    const notSelectedPapers = ranked.filter((p) => !p.selected);
    await emit({
      type: 'stage',
      stepId: 'rank',
      name: 'Ranking papers',
      status: 'done',
      output: { considered: ranked.length, selected: selectedPapers.length },
      durationMs: Date.now() - t2,
    });

    // Stage 4 & 5: Read & summarize selected papers in parallel (concurrency 3)
    const t3 = Date.now();
    await emit({
      type: 'stage',
      stepId: 'read_summarize',
      name: `Reading & summarizing ${selectedPapers.length} papers`,
      status: 'running',
    });
    const readTool = getTool('read_paper')!;
    const summarizeTool = getTool('summarize_paper')!;

    const summarizedEntries: SummarizedPaperEntry[] = await runWithConcurrency(
      selectedPapers,
      3,
      async (paper) => {
        const readRes = (await readTool.execute(
          { arxivId: paper.arxivId, links: paper.links, abstract: paper.abstract },
          ctx,
        )) as { readDepth: 'fulltext' | 'abstract-only'; text: string };

        await db
          .doc(`users/${uid}/runs/${runId}/papers/${paper.arxivId.replace(/\//g, '_')}`)
          .set({ readDepth: readRes.readDepth }, { merge: true });

        const summary = (await summarizeTool.execute(
          { title: paper.title, text: readRes.text, readDepth: readRes.readDepth },
          ctx,
        )) as PaperSummaryData;

        return { paper, readDepth: readRes.readDepth, summary };
      },
    );

    await emit({
      type: 'stage',
      stepId: 'read_summarize',
      name: `Reading & summarizing ${selectedPapers.length} papers`,
      status: 'done',
      durationMs: Date.now() - t3,
    });

    // Stage 6: Executive summary + Compose report + Link check
    const t4 = Date.now();
    await emit({ type: 'stage', stepId: 'compose', name: 'Composing report', status: 'running' });

    const execResp = await ai.models.generateContent({
      model,
      contents: `Write a crisp 5-to-7 line executive summary of today's ${summarizedEntries.length} selected research papers:\n${JSON.stringify(
        summarizedEntries.map((e) => ({ title: e.paper.title, tldr: e.summary.tldr })),
      )}`,
      config: { temperature: 0.2 },
    });
    const executiveSummary =
      execResp.text?.trim() ||
      `Selected ${summarizedEntries.length} top-scoring papers out of ${ranked.length} considered for ${dateKey}.`;

    const kwCounts = new Map<string, number>();
    for (const p of ranked) {
      for (const k of p.keywords) kwCounts.set(k, (kwCounts.get(k) ?? 0) + 1);
    }
    const topKeywords = [...kwCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([keyword, count]) => ({ keyword, count }));

    const composeTool = getTool('compose_report')!;
    const { markdown, html } = (await composeTool.execute(
      {
        date: dateKey,
        agentName: agent.name,
        modelName: model,
        runId,
        executiveSummary,
        consideredCount: ranked.length,
        selectedEntries: summarizedEntries,
        notSelectedPapers,
        topKeywords,
      },
      ctx,
    )) as { markdown: string; html: string };

    // Validate canonical links
    const linkChecks = await validatePaperLinks(
      summarizedEntries.map((e) => e.paper.links.abstract),
      3000,
    );
    const brokenLinks = linkChecks.filter((l) => !l.ok);
    if (brokenLinks.length > 0) {
      await emit({
        type: 'info',
        stepId: 'link_check',
        name: 'Link validation warning',
        status: 'done',
        output: { brokenLinks },
      });
    }

    await emit({
      type: 'stage',
      stepId: 'compose',
      name: 'Composing report',
      status: 'done',
      durationMs: Date.now() - t4,
    });

    // Stage 7: Save artifact (+ optional Drive auto-save)
    const saveTool = getTool('save_artifact')!;
    const { artifactId } = (await saveTool.execute(
      { title: `Daily Research Digest: ${dateKey}`, markdown, html, runId },
      ctx,
    )) as { artifactId: string };

    if (trigger !== 'schedule' && settings.digest.autoSaveToDrive && settings.drive.connected) {
      const driveTool = getTool('export_to_drive')!;
      await driveTool.execute({ artifactId }, ctx).catch(async (err) => {
        await emit({
          type: 'error',
          stepId: 'drive_export',
          name: 'Auto-save to Google Drive failed',
          status: 'failed',
          output: { message: err instanceof Error ? err.message : 'Drive export error' },
        });
      });
    }

    await runRef.set(
      {
        status: 'done',
        finishedAt: Date.now(),
        artifactId,
        stats: {
          considered: ranked.length,
          selected: selectedPapers.length,
          tokensIn: 0,
          tokensOut: 0,
        },
      },
      { merge: true },
    );

    return { runId, artifactId };
  } catch (err) {
    const classified = classifyGeminiError(err);
    await emit({
      type: 'error',
      stepId: 'run_error',
      name: 'Run failed',
      status: 'failed',
      output: { message: classified.message },
    });
    await runRef.set(
      {
        status: 'failed',
        finishedAt: Date.now(),
        error: classified.message,
      },
      { merge: true },
    );
    throw err;
  }
}

export async function runAgentToolLoop(params: {
  uid: string;
  agent: AgentProfile;
  settings: UserSettings;
  history: Content[];
  userMessage: string;
  onTextChunk?: (chunk: string) => void;
  onToolEvent?: (event: ToolEventInput) => void;
}): Promise<{ text: string; toolCalls: Array<{ name: string; input: unknown; output: unknown }> }> {
  const { uid, agent, settings, history, userMessage, onTextChunk, onToolEvent } = params;
  const apiKey = await getUserGeminiApiKey(uid);
  const ai = createGeminiClient(apiKey);
  const model = agent.model.useUserDefault
    ? settings.gemini.selectedModel || 'models/gemini-2.5-flash'
    : agent.model.override || settings.gemini.selectedModel || 'models/gemini-2.5-flash';

  const declarations = toGeminiFunctionDeclarations(agent.tools as RegisteredToolName[]);
  const contents: Content[] = [
    ...history,
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const ctx: ToolContext = {
    uid,
    agentId: agent.id,
    model,
    ai,
    settings,
    emit: async (ev) => {
      onToolEvent?.(ev);
    },
  };

  const executedCalls: Array<{ name: string; input: unknown; output: unknown }> = [];
  let finalText = '';

  for (let step = 0; step < agent.limits.maxSteps; step++) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: `${agent.systemPrompt}\n\n${agent.instructions}`,
        temperature: agent.model.temperature,
        maxOutputTokens: agent.model.maxOutputTokens,
        tools: declarations.length > 0 ? [{ functionDeclarations: declarations }] : undefined,
      },
    });

    const candidateParts = response.candidates?.[0]?.content?.parts ?? [];
    const functionCalls = candidateParts
      .map((p) => p.functionCall)
      .filter((fc): fc is NonNullable<typeof fc> => Boolean(fc?.name));

    if (functionCalls.length === 0) {
      finalText = response.text ?? '';
      if (finalText && onTextChunk) {
        onTextChunk(finalText);
      }
      break;
    }

    contents.push({ role: 'model', parts: candidateParts });
    const responseParts: Part[] = [];

    for (const fc of functionCalls) {
      const toolName = fc.name as RegisteredToolName;
      const tool = getTool(toolName);
      const stepId = `tool-${step}-${toolName}`;
      onToolEvent?.({
        type: 'tool_call',
        stepId,
        name: toolName,
        status: 'running',
        input: fc.args ?? {},
      });

      let output: unknown;
      try {
        if (!tool || !agent.tools.includes(toolName)) {
          throw new Error(`Tool "${toolName}" is not permitted for this agent.`);
        }
        const parsedArgs = tool.inputSchema.parse(fc.args ?? {});
        output = await tool.execute(parsedArgs, ctx);
        onToolEvent?.({
          type: 'tool_result',
          stepId,
          name: toolName,
          status: 'done',
          output,
        });
      } catch (err) {
        output = { error: err instanceof Error ? err.message : 'Tool execution failed' };
        onToolEvent?.({
          type: 'tool_result',
          stepId,
          name: toolName,
          status: 'failed',
          output,
        });
      }

      executedCalls.push({ name: toolName, input: fc.args ?? {}, output });
      responseParts.push({
        functionResponse: {
          name: toolName,
          response: { result: output },
        },
      });
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  return { text: finalText, toolCalls: executedCalls };
}
