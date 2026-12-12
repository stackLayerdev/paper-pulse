import { z } from 'zod';
import { apiSuccess, handleApiError } from '@/lib/api/http';
import { requireUser } from '@/lib/auth/require-user';
import { decryptSecret, type EncryptedPayload } from '@/lib/crypto/secrets';
import { getAdminAuth, getAdminDb, isEmulatorActive } from '@/lib/firebase/admin';
import { invalidateGeminiModelCache } from '@/lib/gemini/models';

export const runtime = 'nodejs';

const deleteSchema = z.object({
  confirm: z.literal('DELETE'),
});

export async function DELETE(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    deleteSchema.parse(body);

    const db = getAdminDb();

    // Best-effort revoke Google Drive refresh token if stored
    try {
      const driveSecretSnap = await db.doc(`users/${user.uid}/secrets/googleDrive`).get();
      if (driveSecretSnap.exists) {
        const refreshToken = decryptSecret(driveSecretSnap.data() as EncryptedPayload, {
          aad: `${user.uid}:googleDrive`,
        });
        await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`,
          { method: 'POST', signal: AbortSignal.timeout(5000) }
        ).catch(() => {});
      }
    } catch {
      // Proceed with account deletion even if token revocation fails
    }

    invalidateGeminiModelCache(user.uid);
    await db.recursiveDelete(db.doc(`users/${user.uid}`));

    if (!isEmulatorActive()) {
      await getAdminAuth().deleteUser(user.uid);
    } else {
      await getAdminAuth().deleteUser(user.uid).catch(() => {});
    }

    return apiSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
