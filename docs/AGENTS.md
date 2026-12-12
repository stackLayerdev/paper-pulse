# Adding an Agent or Tool in Under 10 Minutes

PaperPilot treats **agents as data, not code**.

## 1. Add a New Tool (`src/lib/tools/`)

1. Create a file in `src/lib/tools/` exporting an `AgentTool<TInput, TOutput>` with `name`, `description`, `inputSchema` (Zod), `geminiParameters`, and `execute(input, ctx)`.
2. Add the tool name to `REGISTERED_TOOL_NAMES` in `src/lib/agents/schema.ts`.
3. Register it in `ensureToolsRegistered()` inside `src/lib/tools/index.ts`.

## 2. Add a New Agent Profile (`src/lib/agents/builtin/`)

1. Create a builder function returning an `AgentProfile` (`schemaVersion: 1`, `systemPrompt`, `instructions`, `tools`, `limits`, `trigger`, `output`).
2. Seed it in `src/lib/agents/seed.ts` (or create it via Firestore `users/{uid}/agents/{agentId}`).
3. Validate with `validateAgentProfile(profile)`.
