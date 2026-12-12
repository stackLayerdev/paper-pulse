'use client';

export class ApiClientError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export async function apiFetch<T>(
  url: string,
  getIdToken: () => Promise<string | null>,
  init?: RequestInit
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new ApiClientError('UNAUTHORIZED', 'Please sign in to continue.', 401);
  }

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: T;
    error?: { code?: string; message?: string };
  } | null;

  if (!res.ok || !json?.ok || json.data === undefined) {
    throw new ApiClientError(
      json?.error?.code || 'REQUEST_FAILED',
      json?.error?.message || `Request failed with HTTP ${res.status}`,
      res.status
    );
  }

  return json.data;
}
