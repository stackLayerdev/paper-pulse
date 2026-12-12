import { getAdminDb } from '@/lib/firebase/admin';
import { buildDailyResearchDigestAgent } from './builtin/daily-research-digest';
import { buildResearchAssistantAgent } from './builtin/research-assistant';
import type { AgentProfile } from '@/types/domain';

export async function ensureBuiltinAgentsSeeded(uid: string): Promise<AgentProfile[]> {
  const db = getAdminDb();
  const colRef = db.collection(`users/${uid}/agents`);
  const snap = await colRef.get();

  const existingIds = new Set(snap.docs.map((d) => d.id));
  const now = Date.now();
  const defaults = [
    buildDailyResearchDigestAgent(now),
    buildResearchAssistantAgent(now),
  ];

  for (const agent of defaults) {
    if (!existingIds.has(agent.id)) {
      await colRef.doc(agent.id).set(agent);
    }
  }

  const refreshed = await colRef.get();
  return refreshed.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AgentProfile, 'id'>) }));
}
