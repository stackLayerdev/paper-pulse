import crypto from 'node:crypto';
import { getServerEnv } from '@/lib/env';
import { ForbiddenError, ServiceUnavailableError } from '@/lib/firebase/admin';

export const DRIVE_OAUTH_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const STATE_TTL_SECONDS = 600;

export class DriveOAuthConfigError extends ServiceUnavailableError {
  constructor(message = 'Google Drive OAuth credentials are not configured on the server.') {
    super(message);
    this.name = 'DriveOAuthConfigError';
  }
}

export class DriveRevokedError extends Error {
  constructor(message = 'Google Drive access was revoked or expired. Please reconnect your Drive account.') {
    super(message);
    this.name = 'DriveRevokedError';
  }
}

export class DriveOAuthExchangeError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DriveOAuthExchangeError';
    this.code = code;
  }
}

export interface DriveOAuthStatePayload {
  uid: string;
  nonce: string;
  returnTo: 'settings' | 'onboarding';
  exp: number;
}

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
}

export interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type: string;
}

function getOAuthEndpoints() {
  return {
    authUrl:
      process.env.GOOGLE_OAUTH_AUTH_URL?.trim() || 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl:
      process.env.GOOGLE_OAUTH_TOKEN_URL?.trim() || 'https://oauth2.googleapis.com/token',
    revokeUrl:
      process.env.GOOGLE_OAUTH_REVOKE_URL?.trim() || 'https://oauth2.googleapis.com/revoke',
  };
}

export function getGoogleOAuthConfig() {
  const env = getServerEnv();
  if (
    !env.GOOGLE_OAUTH_CLIENT_ID ||
    !env.GOOGLE_OAUTH_CLIENT_SECRET ||
    !env.GOOGLE_OAUTH_REDIRECT_URI
  ) {
    throw new DriveOAuthConfigError(
      'Missing GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, or GOOGLE_OAUTH_REDIRECT_URI.',
    );
  }
  return {
    clientId: env.GOOGLE_OAUTH_CLIENT_ID,
    clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET,
    redirectUri: env.GOOGLE_OAUTH_REDIRECT_URI,
  };
}

export function generatePkcePair(): PkcePair {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function signDriveOAuthState(
  uid: string,
  returnTo: 'settings' | 'onboarding' = 'settings',
  ttlSeconds = STATE_TTL_SECONDS,
): { state: string; nonce: string } {
  const { INTERNAL_SIGNING_SECRET } = getServerEnv();
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload: DriveOAuthStatePayload = {
    uid,
    nonce,
    returnTo,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', INTERNAL_SIGNING_SECRET).update(body).digest('base64url');
  return { state: `${body}.${sig}`, nonce };
}

export function verifyDriveOAuthState(state: string): DriveOAuthStatePayload {
  const { INTERNAL_SIGNING_SECRET } = getServerEnv();
  const parts = state.split('.');
  if (parts.length !== 2) {
    throw new ForbiddenError('Malformed Google Drive OAuth state.');
  }
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', INTERNAL_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new ForbiddenError('Invalid Google Drive OAuth state signature.');
  }

  let parsed: DriveOAuthStatePayload;
  try {
    parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as DriveOAuthStatePayload;
  } catch {
    throw new ForbiddenError('Unreadable Google Drive OAuth state payload.');
  }

  if (
    !parsed.uid ||
    !parsed.nonce ||
    (parsed.returnTo !== 'settings' && parsed.returnTo !== 'onboarding') ||
    typeof parsed.exp !== 'number'
  ) {
    throw new ForbiddenError('Incomplete Google Drive OAuth state claims.');
  }

  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    throw new ForbiddenError('Google Drive OAuth session expired. Please try connecting again.');
  }

  return parsed;
}

export function buildDriveAuthUrl(params: {
  state: string;
  codeChallenge: string;
}): string {
  const { clientId, redirectUri } = getGoogleOAuthConfig();
  const { authUrl } = getOAuthEndpoints();
  const url = new URL(authUrl);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', DRIVE_OAUTH_SCOPE);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('include_granted_scopes', 'true');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export async function exchangeCodeForTokens(params: {
  code: string;
  codeVerifier: string;
}): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();
  const { tokenUrl } = getOAuthEndpoints();

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code: params.code,
    code_verifier: params.codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    error_description?: string;
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    scope?: string;
    token_type?: string;
  };

  if (!res.ok || !json.access_token) {
    throw new DriveOAuthExchangeError(
      json.error ?? `HTTP_${res.status}`,
      json.error_description || json.error || 'Failed to exchange Google Drive authorization code.',
    );
  }

  return {
    access_token: json.access_token,
    expires_in: json.expires_in ?? 3600,
    refresh_token: json.refresh_token,
    scope: json.scope,
    token_type: json.token_type ?? 'Bearer',
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const { tokenUrl } = getOAuthEndpoints();

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    error_description?: string;
    access_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };

  if (!res.ok || !json.access_token) {
    if (json.error === 'invalid_grant') {
      throw new DriveRevokedError(
        'Google Drive access was revoked or the refresh token expired. Please reconnect Google Drive in Settings.',
      );
    }
    throw new DriveOAuthExchangeError(
      json.error ?? `HTTP_${res.status}`,
      json.error_description || json.error || 'Failed to refresh Google Drive access token.',
    );
  }

  return {
    access_token: json.access_token,
    expires_in: json.expires_in ?? 3600,
    scope: json.scope,
    token_type: json.token_type ?? 'Bearer',
  };
}

export async function revokeGoogleToken(token: string): Promise<boolean> {
  const { revokeUrl } = getOAuthEndpoints();
  const body = new URLSearchParams({ token });
  const res = await fetch(revokeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return res.ok;
}
