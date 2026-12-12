# PaperPilot

AI Research Agent that collects newly published arXiv & Hugging Face papers daily, extracts keywords, ranks by topic relevance and trend, deeply reads the top N papers, and produces one structured report artifact with canonical original links and one-click Google Drive export.

## Architecture

- **Framework:** Next.js App Router (TypeScript strict), Tailwind CSS v4, Radix/shadcn-style primitives
- **Auth & Database:** Firebase Auth (Google) + Firestore (`users/{uid}/**` with server-only `secrets/**`)
- **AI:** `@google/genai` using each user's encrypted Gemini API key (AES-256-GCM)
- **Drive Export:** Server-side OAuth 2.0 + PKCE (`drive.file` scope) with encrypted offline refresh tokens
- **Agents:** Data-driven `AgentProfile` schemas executed by a single generic runtime + Zod tool registry

## Environment Variables

Copy `.env.example` to `.env.local` and configure:
- `NEXT_PUBLIC_FIREBASE_*`
- `FIREBASE_ADMIN_*` (or `FIREBASE_SERVICE_ACCOUNT_JSON`)
- `SECRETS_ENCRYPTION_KEY` (32-byte base64)
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`
- `CRON_SECRET`, `INTERNAL_SIGNING_SECRET`
- `FEATURE_BOT_BUILDER=false`

## Local Development & Verification

```bash
pnpm install
pnpm dev
```

Run the full verification suite:

```bash
pnpm lint
pnpm typecheck
firebase emulators:exec --project paperpilot-emulator --only auth,firestore "pnpm test"
pnpm build
```
