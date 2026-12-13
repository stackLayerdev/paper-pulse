import crypto from 'node:crypto';
import { jsPDF } from 'jspdf';
import { decryptSecret, encryptSecret, type EncryptedPayload } from '@/lib/crypto/secrets';
import { getAdminDb, NotFoundError } from '@/lib/firebase/admin';
import { updateUserDocFields } from '@/lib/firebase/user-settings';
import { DEFAULT_USER_SETTINGS, type ArtifactRecord, type DriveExportFormat, type UserDoc } from '@/types/domain';

export const PAPERPILOT_DRIVE_FOLDER_NAME = 'PaperPilot Reports';

export class DriveDisconnectedError extends Error {
  readonly code = 'DRIVE_DISCONNECTED';

  constructor(
    message = 'Google Drive is not connected or access was revoked. Connect Google Drive in Settings.',
  ) {
    super(message);
    this.name = 'DriveDisconnectedError';
  }
}

export class DriveDuplicateFileError extends Error {
  readonly code = 'DRIVE_FILE_EXISTS';
  readonly existingFileId: string;
  readonly existingWebViewLink: string;

  constructor(existingFileId: string, existingWebViewLink: string) {
    super('This artifact has already been saved to Google Drive. Choose Replace or Save a copy.');
    this.name = 'DriveDuplicateFileError';
    this.existingFileId = existingFileId;
    this.existingWebViewLink = existingWebViewLink;
  }
}

export class DriveUploadError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'DriveUploadError';
    this.status = status;
  }
}

function getDriveApiOrigin(): string {
  return (process.env.GOOGLE_DRIVE_API_URL?.trim() || 'https://www.googleapis.com').replace(
    /\/+$/,
    '',
  );
}

function driveAad(uid: string): string {
  return `${uid}:googleDrive`;
}

function oauthAad(uid: string): string {
  return `${uid}:googleDriveOAuthState`;
}

export async function saveTransientOAuthVerifier(
  uid: string,
  nonce: string,
  codeVerifier: string,
): Promise<void> {
  const db = getAdminDb();
  const encrypted = encryptSecret(
    JSON.stringify({ nonce, codeVerifier, exp: Date.now() + 10 * 60_000 }),
    { aad: oauthAad(uid) },
  );
  await db.doc(`users/${uid}/secrets/googleDriveOAuth`).set({
    ...encrypted,
    updatedAt: new Date().toISOString(),
  });
}

export async function consumeTransientOAuthVerifier(
  uid: string,
  expectedNonce: string,
): Promise<string> {
  const db = getAdminDb();
  const ref = db.doc(`users/${uid}/secrets/googleDriveOAuth`);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new DriveDisconnectedError('Google Drive OAuth session not found or already used.');
  }
  const data = snap.data() as EncryptedPayload;
  await ref.delete().catch(() => undefined);

  const plaintext = decryptSecret(
    { ciphertext: data.ciphertext, iv: data.iv, tag: data.tag },
    { aad: oauthAad(uid) },
  );
  const parsed = JSON.parse(plaintext) as { nonce: string; codeVerifier: string; exp: number };
  if (parsed.nonce !== expectedNonce || parsed.exp < Date.now()) {
    throw new DriveDisconnectedError('Google Drive OAuth verification failed or expired.');
  }
  return parsed.codeVerifier;
}

export async function saveDriveRefreshToken(uid: string, refreshToken: string): Promise<void> {
  const db = getAdminDb();
  const encrypted = encryptSecret(refreshToken, { aad: driveAad(uid) });
  await db.doc(`users/${uid}/secrets/googleDrive`).set({
    ...encrypted,
    updatedAt: new Date().toISOString(),
  });
}

export async function getDriveRefreshToken(uid: string): Promise<string | null> {
  const db = getAdminDb();
  const snap = await db.doc(`users/${uid}/secrets/googleDrive`).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as EncryptedPayload;
  return decryptSecret(
    { ciphertext: data.ciphertext, iv: data.iv, tag: data.tag },
    { aad: driveAad(uid) },
  );
}

export async function saveDriveAccessToken(uid: string, accessToken: string): Promise<void> {
  const db = getAdminDb();
  const encrypted = encryptSecret(accessToken, { aad: driveAad(uid) });
  await db.doc(`users/${uid}/secrets/googleDrive`).set({
    ...encrypted,
    updatedAt: new Date().toISOString(),
  });
}

export async function getDriveAccessToken(uid: string): Promise<string | null> {
  const db = getAdminDb();
  const snap = await db.doc(`users/${uid}/secrets/googleDrive`).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as EncryptedPayload;
  return decryptSecret(
    { ciphertext: data.ciphertext, iv: data.iv, tag: data.tag },
    { aad: driveAad(uid) },
  );
}

export async function clearDriveConnection(uid: string): Promise<UserDoc> {
  const db = getAdminDb();
  // Firebase Drive access tokens are short-lived and cannot be refreshed server-side,
  // so there is no refresh token to revoke. Clear the stored token and mark
  // the connection as disconnected locally.
  await getDriveAccessToken(uid).catch(() => null);
  await db
    .doc(`users/${uid}/secrets/googleDrive`)
    .delete()
    .catch(() => undefined);
  return updateUserDocFields(uid, {
    settings: {
      drive: {
        connected: false,
        email: null,
        folderId: null,
        folderName: null,
        connectedAt: null,
      },
    },
  });
}

export async function getValidDriveAccessToken(uid: string): Promise<string> {
  const accessToken = await getDriveAccessToken(uid);
  if (!accessToken) {
    throw new DriveDisconnectedError();
  }
  return accessToken;
}

export async function getDriveAccountEmail(accessToken: string): Promise<string | null> {
  const origin = getDriveApiOrigin();
  const res = await fetch(`${origin}/drive/v3/about?fields=user(emailAddress)`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return null;
  }
  const json = (await res.json().catch(() => ({}))) as { user?: { emailAddress?: string } };
  return json.user?.emailAddress ?? null;
}

export async function ensurePaperPilotFolder(
  uid: string,
  accessToken: string,
): Promise<{ folderId: string; folderName: string }> {
  const origin = getDriveApiOrigin();
  const db = getAdminDb();
  const userSnap = await db.doc(`users/${uid}`).get();
  const userDoc = userSnap.data() as Partial<UserDoc> | undefined;
  const savedFolderId = userDoc?.settings?.drive?.folderId;

  if (savedFolderId) {
    const checkRes = await fetch(
      `${origin}/drive/v3/files/${encodeURIComponent(savedFolderId)}?fields=id,name,trashed`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (checkRes.ok) {
      const folder = (await checkRes.json()) as { id: string; name?: string; trashed?: boolean };
      if (!folder.trashed && folder.id) {
        return { folderId: folder.id, folderName: folder.name || PAPERPILOT_DRIVE_FOLDER_NAME };
      }
    }
  }

  const query = encodeURIComponent(
    `name='${PAPERPILOT_DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await fetch(`${origin}/drive/v3/files?q=${query}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
    if (found.files && found.files.length > 0) {
      const folder = found.files[0];
      await updateUserDocFields(uid, {
        settings: {
          drive: {
            ...(userDoc?.settings?.drive ?? DEFAULT_USER_SETTINGS.drive),
            folderId: folder.id,
            folderName: folder.name || PAPERPILOT_DRIVE_FOLDER_NAME,
          },
        },
      });
      return { folderId: folder.id, folderName: folder.name || PAPERPILOT_DRIVE_FOLDER_NAME };
    }
  }

  const createRes = await fetch(`${origin}/drive/v3/files?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: PAPERPILOT_DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new DriveUploadError(
      `Failed to create "${PAPERPILOT_DRIVE_FOLDER_NAME}" folder in Google Drive (${createRes.status}): ${errText}`,
      502,
    );
  }

  const created = (await createRes.json()) as { id: string; name?: string };
  const folderName = created.name || PAPERPILOT_DRIVE_FOLDER_NAME;
  await updateUserDocFields(uid, {
    settings: {
      drive: {
        ...(userDoc?.settings?.drive ?? DEFAULT_USER_SETTINGS.drive),
        folderId: created.id,
        folderName,
      },
    },
  });

  return { folderId: created.id, folderName };
}

function buildPdfBufferFromMarkdown(title: string, markdown: string): Buffer {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(title, maxWidth) as string[];
  for (const line of titleLines) {
    doc.text(line, margin, y);
    y += 20;
  }
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const bodyLines = doc.splitTextToSize(markdown, maxWidth) as string[];
  for (const line of bodyLines) {
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += 14;
  }

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(arrayBuffer);
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  mediaContentType: string,
  mediaBytes: Buffer,
): { contentType: string; body: Buffer } {
  const boundary = `paperpilot_${crypto.randomBytes(12).toString('hex')}`;
  const headerPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata,
    )}\r\n--${boundary}\r\nContent-Type: ${mediaContentType}\r\n\r\n`,
    'utf8',
  );
  const footerPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  return {
    contentType: `multipart/related; boundary=${boundary}`,
    body: Buffer.concat([headerPart, mediaBytes, footerPart]),
  };
}

function buildArtifactUploadPayload(
  artifact: ArtifactRecord,
  format: DriveExportFormat,
  isCopy: boolean,
): {
  fileName: string;
  targetMimeType: string;
  mediaContentType: string;
  mediaBytes: Buffer;
} {
  const safeBase = (artifact.title || 'PaperPilot Digest')
    .replace(/[\\/:*?"<>|]/g, '-')
    .trim()
    .slice(0, 120);
  const suffix = isCopy ? ` (Copy ${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')})` : '';

  if (format === 'markdown') {
    return {
      fileName: `${safeBase}${suffix}.md`,
      targetMimeType: 'text/markdown',
      mediaContentType: 'text/markdown; charset=UTF-8',
      mediaBytes: Buffer.from(artifact.markdown || '', 'utf8'),
    };
  }

  if (format === 'pdf') {
    return {
      fileName: `${safeBase}${suffix}.pdf`,
      targetMimeType: 'application/pdf',
      mediaContentType: 'application/pdf',
      mediaBytes: buildPdfBufferFromMarkdown(artifact.title, artifact.markdown || ''),
    };
  }

  const htmlDocument =
    artifact.html?.trim() ||
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeBase}</title></head><body><pre>${artifact.markdown
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')}</pre></body></html>`;

  return {
    fileName: `${safeBase}${suffix}`,
    targetMimeType: 'application/vnd.google-apps.document',
    mediaContentType: 'text/html; charset=UTF-8',
    mediaBytes: Buffer.from(htmlDocument, 'utf8'),
  };
}

export async function uploadArtifactToDrive(
  uid: string,
  artifactId: string,
  options: {
    format?: DriveExportFormat;
    mode?: 'replace' | 'copy';
  } = {},
): Promise<{
  fileId: string;
  webViewLink: string;
  savedAt: string;
  format: DriveExportFormat;
  folderName: string;
}> {
  const db = getAdminDb();
  const artifactRef = db.doc(`users/${uid}/artifacts/${artifactId}`);
  const artifactSnap = await artifactRef.get();
  if (!artifactSnap.exists) {
    throw new NotFoundError(`Artifact "${artifactId}" was not found.`);
  }
  const artifact = { id: artifactSnap.id, ...(artifactSnap.data() as Omit<ArtifactRecord, 'id'>) };

  if (artifact.drive?.fileId && !options.mode) {
    throw new DriveDuplicateFileError(artifact.drive.fileId, artifact.drive.webViewLink);
  }

  const userSnap = await db.doc(`users/${uid}`).get();
  const userDoc = userSnap.data() as Partial<UserDoc> | undefined;
  const format = options.format ?? userDoc?.settings?.drive?.defaultFormat ?? 'gdoc';

  const accessToken = await getValidDriveAccessToken(uid);
  const { folderId, folderName } = await ensurePaperPilotFolder(uid, accessToken);

  const isReplace = Boolean(artifact.drive?.fileId && options.mode === 'replace');
  const isCopy = Boolean(artifact.drive?.fileId && options.mode === 'copy');
  const payload = buildArtifactUploadPayload(artifact, format, isCopy);

  const metadata: Record<string, unknown> = {
    name: payload.fileName,
  };
  if (!isReplace) {
    metadata.parents = [folderId];
    metadata.mimeType = payload.targetMimeType;
  }

  const multipart = buildMultipartBody(metadata, payload.mediaContentType, payload.mediaBytes);
  const origin = getDriveApiOrigin();
  const url = isReplace
    ? `${origin}/upload/drive/v3/files/${encodeURIComponent(
        artifact.drive!.fileId,
      )}?uploadType=multipart&fields=id,webViewLink`
    : `${origin}/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink`;

  const uploadRes = await fetch(url, {
    method: isReplace ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': multipart.contentType,
    },
    body: new Uint8Array(multipart.body),
  });

    if (uploadRes.status === 401 || uploadRes.status === 403) {
      await clearDriveConnection(uid);
      throw new DriveDisconnectedError(
        'Google Drive authorization expired or is missing the drive.file scope. Please reconnect.',
      );
    }

  if (!uploadRes.ok) {
    const errBody = await uploadRes.text().catch(() => '');
    throw new DriveUploadError(
      `Google Drive upload failed (${uploadRes.status}): ${errBody || uploadRes.statusText}`,
      502,
    );
  }

  const uploaded = (await uploadRes.json()) as { id: string; webViewLink?: string };
  const savedAt = new Date().toISOString();
  const webViewLink =
    uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;

  await artifactRef.set(
    {
      drive: {
        fileId: uploaded.id,
        webViewLink,
        savedAt,
        format,
      },
    },
    { merge: true },
  );

  return {
    fileId: uploaded.id,
    webViewLink,
    savedAt,
    format,
    folderName,
  };
}
