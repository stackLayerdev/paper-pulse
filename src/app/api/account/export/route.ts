import { apiSuccess, handleApiError } from '@/lib/api/http';
import { requireUser } from '@/lib/auth/require-user';
import { getAdminDb } from '@/lib/firebase/admin';
import { getOrCreateUserDoc } from '@/lib/firebase/user-settings';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const db = getAdminDb();
    const userDoc = await getOrCreateUserDoc(user);

    const [agentsSnap, runsSnap, artifactsSnap, convsSnap] = await Promise.all([
      db.collection(`users/${user.uid}/agents`).get(),
      db.collection(`users/${user.uid}/runs`).get(),
      db.collection(`users/${user.uid}/artifacts`).get(),
      db.collection(`users/${user.uid}/conversations`).get(),
    ]);

    return apiSuccess({
      exportedAt: new Date().toISOString(),
      uid: user.uid,
      profile: userDoc.profile,
      settings: userDoc.settings,
      agents: agentsSnap.docs.map((d) => d.data()),
      runs: runsSnap.docs.map((d) => d.data()),
      artifacts: artifactsSnap.docs.map((d) => d.data()),
      conversations: convsSnap.docs.map((d) => d.data()),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
