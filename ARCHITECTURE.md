# System Architecture

## Overview

PaperPulse separates presentation, agent orchestration, academic data adapters, and multi-tenant persistence into modular layers:

- **Frontend (`src/app`, `src/components`)**: Next.js 15 App Router with React 19, Tailwind CSS v4, dark-first theme, and responsive chat workspace.
- **Agent System (`src/lib/agents/`)**:
  - `skills.ts`: Zod-validated skill registry (`academic_paper_search`, `research_report_synthesis`, `general_assistant_response`).
  - `builder.ts`: Conversational Agent Builder specification generator and validator (`buildAgentFromSpecification`, `validateAgentDefinition`).
  - `registry.ts`: Resolves system and user agents by ID or `#hashtag` without hardcoded agent branches.
  - `runtime.ts`: Unified `executeAgent()` pipeline enforcing lifecycle state, authorization, and skill execution.
- **Research Adapters (`src/lib/research/`)**:
  - `providers.ts`: OpenAlex, Semantic Scholar, Crossref, and arXiv HTTP adapters.
  - `engine.ts`: Keyword extraction, DOI/title deduplication, multi-factor ranking, and grounded report synthesis.
- **Model Adapters (`src/lib/models/adapters.ts`)**: Provider-independent interface for `builtin`, `openai`, `anthropic`, and `gemini`.
- **Data & Auth (`src/lib/firebase/`)**: Client SDK for user-scoped Firestore/Storage operations and Admin SDK for server-side token verification.
