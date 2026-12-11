import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { requireAuthenticatedCaller, UnauthorizedError } from '@/lib/firebase/admin';

describe('Security, Isolation & Secret Hygiene', () => {
  it('enforces owner-only rules in firestore.rules and storage.rules', () => {
    const firestoreRules = fs.readFileSync(
      path.resolve(process.cwd(), 'firestore.rules'),
      'utf8'
    );
    const storageRules = fs.readFileSync(
      path.resolve(process.cwd(), 'storage.rules'),
      'utf8'
    );

    expect(firestoreRules).toContain('request.auth.uid == uid');
    expect(firestoreRules).toContain('allow read, write: if false;');
    expect(storageRules).toContain('request.auth.uid == uid');
    expect(storageRules).toContain('allow read, write: if false;');
  });

  it('does not persist user API keys in localStorage or server files', () => {
    const apiKeyProvider = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/providers/api-key-provider.tsx'),
      'utf8'
    );
    expect(apiKeyProvider).not.toMatch(/localStorage\.(setItem|getItem)/);
    expect(apiKeyProvider).not.toMatch(/sessionStorage\.(setItem|getItem)/);
  });

  it('rejects requests without valid Bearer tokens in requireAuthenticatedCaller', async () => {
    const req = new Request('http://localhost:3000/api/agents/execute');
    await expect(requireAuthenticatedCaller(req)).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });

  it('excludes .env.local and admin service accounts in .gitignore', () => {
    const gitignore = fs.readFileSync(
      path.resolve(process.cwd(), '.gitignore'),
      'utf8'
    );
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('*serviceAccount*.json');
  });
});
