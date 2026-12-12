import http from 'node:http';

const PORT = Number(process.env.MOCK_GEMINI_PORT || 4010);

const MODELS = [
  {
    name: 'models/gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    description: 'Fast multimodal model',
    inputTokenLimit: 1048576,
    outputTokenLimit: 8192,
    supportedGenerationMethods: ['generateContent'],
  },
  {
    name: 'models/gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    description: 'Deep reasoning model',
    inputTokenLimit: 2097152,
    outputTokenLimit: 8192,
    supportedGenerationMethods: ['generateContent'],
  },
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const apiKey = req.headers['x-goog-api-key'] || url.searchParams.get('key') || '';

  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === 'GET' && /^\/v1(?:beta)?\/models$/.test(url.pathname)) {
    if (apiKey === 'INVALID_KEY') {
      res.writeHead(400);
      res.end(
        JSON.stringify({
          error: { code: 400, message: 'API key not valid. Please pass a valid API key.' },
        })
      );
      return;
    }
    res.writeHead(200);
    res.end(JSON.stringify({ models: MODELS }));
    return;
  }

  if (req.method === 'POST' && /:generateContent$/.test(url.pathname)) {
    res.writeHead(200);
    res.end(
      JSON.stringify({
        candidates: [
          {
            content: { parts: [{ text: 'OK' }], role: 'model' },
            finishReason: 'STOP',
          },
        ],
        usageMetadata: {
          promptTokenCount: 8,
          candidatesTokenCount: 2,
          totalTokenCount: 10,
        },
      })
    );
    return;
  }

  // Mock Google OAuth & Drive endpoints for Phase 3+ E2E tests
  if (req.method === 'GET' && url.pathname === '/o/oauth2/v2/auth') {
    const redirectUri = url.searchParams.get('redirect_uri');
    const state = url.searchParams.get('state');
    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set('code', 'mock-oauth-code-123');
    callbackUrl.searchParams.set('state', state || '');
    res.writeHead(302, { Location: callbackUrl.toString() });
    res.end();
    return;
  }

  if (req.method === 'POST' && url.pathname === '/oauth2/token') {
    res.writeHead(200);
    res.end(
      JSON.stringify({
        access_token: 'mock-access-token',
        expires_in: 3600,
        refresh_token: 'mock-refresh-token-xyz',
        scope: 'https://www.googleapis.com/auth/drive.file',
        token_type: 'Bearer',
      })
    );
    return;
  }

  if (req.method === 'POST' && url.pathname === '/oauth2/revoke') {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/drive/v3/about') {
    res.writeHead(200);
    res.end(JSON.stringify({ user: { emailAddress: 'drive-user@example.com' } }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/drive/v3/files') {
    res.writeHead(200);
    res.end(JSON.stringify({ files: [{ id: 'mock-folder-id', name: 'PaperPilot Reports' }] }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/drive/v3/files') {
    res.writeHead(200);
    res.end(JSON.stringify({ id: 'mock-folder-id', name: 'PaperPilot Reports' }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: { message: `Unhandled mock route: ${req.method} ${url.pathname}` } }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Mock Gemini server listening on http://127.0.0.1:${PORT}`);
});
