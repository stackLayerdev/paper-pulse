import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { requireUser } from '@/lib/auth/require-user';
import { UnauthorizedError } from '@/lib/firebase/admin';

describe('Security, Isolation & Secret Hygiene', () => {
  it('enforces owner-only rules and unconditional secrets/** deny in firestore.rules', () => {
    const firestoreRules = fs.readFileSync(
      path.resolve(process.cwd(), 'firestore.rules'),
      'utf8'
    );
    const storageRules = fs.readFileSync(
      path.resolve(process.cwd(), 'storage.rules'),
      'utf8'
    );

    expect(firestoreRules).toContain('request.auth.uid == uid');
    expect(firestoreRules).toContain('match /secrets/{secretId}');
    expect(firestoreRules).toContain('allow read, write: if false;');
    expect(storageRules).toContain('request.auth.uid == uid');
    expect(storageRules).toContain('allow read, write: if false;');
  });

  it('rejects requests without valid Bearer tokens in requireUser', async () => {
    const req = new Request('http://localhost:3000/api/settings/gemini');
    await expect(requireUser(req)).rejects.toBeInstanceOf(UnauthorizedError);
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
