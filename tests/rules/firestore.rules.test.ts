import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const RUN_EMULATOR_TESTS = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

describe.skipIf(!RUN_EMULATOR_TESTS)('Firestore Security Rules (Emulator)', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const [host, portStr] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
    testEnv = await initializeTestEnvironment({
      projectId: 'paperpilot-rules-test',
      firestore: {
        host,
        port: Number(portStr),
        rules: fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('allows owner to read/write own user doc, runs, artifacts, and conversations', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(alice, 'users/alice'), { profile: { email: 'a@example.com' } }));
    await assertSucceeds(getDoc(doc(alice, 'users/alice')));
    await assertSucceeds(setDoc(doc(alice, 'users/alice/runs/run-1'), { status: 'running' }));
    await assertSucceeds(setDoc(doc(alice, 'users/alice/artifacts/art-1'), { title: 'Digest' }));
    await assertSucceeds(
      setDoc(doc(alice, 'users/alice/conversations/c1/messages/m1'), { role: 'user' })
    );
  });

  it('denies cross-user reads and writes', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice'), { profile: { email: 'a@example.com' } });
      await setDoc(doc(ctx.firestore(), 'users/alice/artifacts/art-1'), { title: 'Private' });
    });

    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(getDoc(doc(bob, 'users/alice')));
    await assertFails(getDoc(doc(bob, 'users/alice/artifacts/art-1')));
    await assertFails(setDoc(doc(bob, 'users/alice/runs/run-2'), { status: 'hacked' }));
  });

  it('denies client reads and writes to secrets/** even for the owner', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users/alice/secrets/gemini'), {
        ciphertext: 'abc',
        iv: 'def',
        tag: 'ghi',
      });
    });

    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(getDoc(doc(alice, 'users/alice/secrets/gemini')));
    await assertFails(
      setDoc(doc(alice, 'users/alice/secrets/gemini'), { ciphertext: 'x', iv: 'y', tag: 'z' })
    );
  });

  it('denies unauthenticated access everywhere', async () => {
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, 'users/alice')));
    await assertFails(setDoc(doc(anon, 'users/alice'), { hello: 'world' }));
  });
});
