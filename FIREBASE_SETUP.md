# Firebase Setup

## Project Configuration

PaperPulse connects to Firebase for Authentication, Cloud Firestore, and Firebase Storage.

### 1. Authentication
- Enable **Google** sign-in provider in Firebase Console → Authentication → Sign-in method.
- Add your local (`localhost`) and Vercel production/preview domains to **Authorized domains**.
- Only basic profile & email scopes are requested at login.

### 2. Firestore Data Structure
All private user data is isolated under `users/{uid}`:
- `users/{uid}` — User profile & onboarding state
- `users/{uid}/chats/{chatId}` — Conversation metadata & chat settings
- `users/{uid}/chats/{chatId}/messages/{messageId}` — Messages & document cards
- `users/{uid}/documents/{documentId}` — Generated research reports & metadata
- `users/{uid}/tasks/{taskId}` — Execution task records
- `users/{uid}/agents/{agentId}` — User-created agents (v2.0)

### 3. Security Rules & Indexes
Deploy the included rules and indexes:
```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project <your-project-id>
```
