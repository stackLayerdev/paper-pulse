import { NextRequest } from 'next/server';
import { z } from 'zod';
import type { Content } from '@google/genai';
import { requireUser } from '@/lib/auth/require-user';
import { apiError, handleApiError } from '@/lib/api/http';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import { getOrCreateUserDoc } from '@/lib/firebase/user-settings';
import { ensureBuiltinAgentsSeeded } from '@/lib/agents/seed';
import { runAgentToolLoop } from '@/lib/agents/runtime';
import type { AgentProfile, MessageRecord } from '@/types/domain';

export const runtime = 'nodejs';
export const maxDuration = 120;

const chatRequestSchema = z.object({
  agentId: z.string().min(1),
  conversationId: z.string().min(1),
  message: z.string().min(1).max(8000),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = chatRequestSchema.parse(await request.json());

    const userDoc = await getOrCreateUserDoc(user);
    if (!userDoc.settings.gemini.connected) {
      return apiError(
        'Connect your Gemini API key in Settings before chatting.',
        400,
        'GEMINI_NOT_CONNECTED',
      );
    }

    await ensureBuiltinAgentsSeeded(user.uid);
    const db = getAdminDb();
    const agentSnap = await db.doc(`users/${user.uid}/agents/${body.agentId}`).get();
    if (!agentSnap.exists) {
      throw new NotFoundError(`Agent "${body.agentId}" not found.`);
    }
    const agent = { id: agentSnap.id, ...(agentSnap.data() as Omit<AgentProfile, 'id'>) };

    const convRef = db.doc(`users/${user.uid}/conversations/${body.conversationId}`);
    const convSnap = await convRef.get();
    const now = Date.now();
    if (!convSnap.exists) {
      await convRef.set({
        agentId: agent.id,
        title: body.message.slice(0, 60),
        createdAt: now,
        updatedAt: now,
      });
    } else {
      const data = convSnap.data() as { title?: string };
      await convRef.set(
        {
          updatedAt: now,
          ...(data.title === 'New conversation' ? { title: body.message.slice(0, 60) } : {}),
        },
        { merge: true },
      );
    }

    const prevMsgsSnap = await convRef
      .collection('messages')
      .orderBy('createdAt', 'asc')
      .limit(20)
      .get();
    const history: Content[] = prevMsgsSnap.docs.map((d) => {
      const m = d.data() as MessageRecord;
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      };
    });

    await convRef.collection('messages').add({
      role: 'user',
      content: body.message,
      createdAt: now,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        };

        try {
          const result = await runAgentToolLoop({
            uid: user.uid,
            agent,
            settings: userDoc.settings,
            history,
            userMessage: body.message,
            onToolEvent: (ev) => sendEvent('tool', ev),
            onTextChunk: (text) => {
              // Stream in clean word-group chunks for smooth UI rendering
              const words = text.split(/(\s+)/);
              for (let i = 0; i < words.length; i += 4) {
                sendEvent('token', { text: words.slice(i, i + 4).join('') });
              }
            },
          });

          const assistantMsgRef = await convRef.collection('messages').add({
            role: 'assistant',
            content: result.text || 'Done.',
            toolCalls: result.toolCalls,
            createdAt: Date.now(),
          });

          sendEvent('done', { messageId: assistantMsgRef.id });
        } catch (err) {
          sendEvent('error', {
            message: err instanceof Error ? err.message : 'Chat generation failed.',
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
