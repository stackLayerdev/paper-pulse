# Security & Privacy Controls

## 1. Multi-Tenant Data Isolation
- Firestore Security Rules (`firestore.rules`) and Storage Security Rules (`storage.rules`) enforce `request.auth != null && request.auth.uid == uid` on all user collections and storage paths.
- Server-side routes verify Firebase ID tokens via Firebase Admin SDK (`requireAuthenticatedCaller`) and never trust client-supplied UIDs.

## 2. User API Key Privacy
- User-supplied OpenAI, Anthropic, and Gemini API keys are stored strictly in React memory (`ApiKeyProvider`) for the active browser session.
- Keys are never written to `localStorage`, `sessionStorage`, Firestore, Firebase Storage, environment variables, or server logs.
- When backend-proxied providers are invoked, the key is passed transiently for that single request only.
- Unattended scheduled automations cannot use session-only user keys.

## 3. Role-Gated Builder
- `/api/builder` requires Firebase Admin token verification and `ADMIN_EMAILS` membership in Version 1.0.
