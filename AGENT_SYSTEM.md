# Agent System & Conversational Builder

## Unified Agent Architecture

No agent in PaperPulse is hardcoded. Every agent—including the v1.0 Research Agent (`#research`)—is an `AgentDefinition` instantiated through `buildAgentFromSpecification()` and executed by `executeAgent()`.

### Lifecycle States
`draft` → `configuring` → `testing` → `ready` → `published` → `paused` / `disabled`.

### Registered Skills
- `academic_paper_search`: Queries OpenAlex, Semantic Scholar, Crossref, and arXiv; deduplicates and ranks papers.
- `research_report_synthesis`: Produces structured `ResearchReport` objects and Markdown with verified links.
- `general_assistant_response`: Conversational Q&A via the configured model adapter.

### Version 1.0 vs Version 2.0 Builder Access
- **Version 1.0**: The conversational Agent Builder (`/api/builder`) is active internally and strictly restricted to administrators (`ADMIN_EMAILS`). Ordinary users receive `403 Forbidden`.
- **Version 2.0**: Unlocks the conversational Builder UI for all users to create, test, and publish custom agents on the exact same runtime.
