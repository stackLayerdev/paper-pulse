# PaperPulse

**One Workspace. Multiple AI Agents. Unlimited Possibilities.**

PaperPulse is a multi-agent AI research and productivity workspace built with Next.js App Router, TypeScript, Tailwind CSS, Firebase Authentication, Cloud Firestore, and Firebase Storage.

## Features (Version 1.0)

- **Public SaaS Website**: Landing page, Privacy Policy, Terms of Service, Security Architecture, and REST API documentation (`/api-docs`).
- **Google Authentication & Onboarding**: Firebase Auth with minimal identity scopes and onboarding persistence.
- **Chat-First Dashboard**: Multi-conversation workspace with pinning, search, rename, delete, Markdown rendering, and stop/retry controls.
- **Hashtag Agent Activation**: Type `#research` or `#assistant` in chat or launch from the Agent Directory.
- **Unified Agent Architecture**: All agents—including the Research Agent—run on the same `AgentDefinition` schema, `SKILL_REGISTRY`, and `AgentRuntime`.
- **Academic Research Agent**: Queries OpenAlex, Semantic Scholar, Crossref, and arXiv, deduplicates results, balances foundational & recent works, and generates citation-verified reports.
- **Integrated Document Viewer & PDF Export**: Inspect reports, filter sections, open verified DOIs/links, and download PDFs.
- **Session-Only API Keys**: User-supplied OpenAI, Anthropic, and Gemini keys live strictly in browser memory and are never persisted.

## Local Development

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env.local` and configure your Firebase Web SDK keys.
3. Run the development server:
   ```bash
   pnpm dev
   ```
4. Run verification checks:
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   pnpm build
   ```
