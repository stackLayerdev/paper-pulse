# Testing & Verification

## Test Suites

- **Unit & Integration Tests (`pnpm test`)**:
  - `tests/agent-architecture.test.ts`: Unified registry, Builder schema validation, v1.0 admin-only Builder gating, and 401/403 API route guards.
  - `tests/research-engine.test.ts`: Keyword extraction, DOI/title deduplication, balanced ranking, report synthesis, Markdown rendering, and PDF generation.
  - `tests/security-isolation.test.ts`: Firestore/Storage rules verification, session-only API key non-persistence, auth token rejection, and `.gitignore` secret hygiene.
- **End-to-End Tests (`pnpm test:e2e`)**:
  - `tests/e2e/landing-and-api.spec.ts`: Public landing page, API docs navigation, and unauthenticated `/dashboard` → `/login` redirect.
