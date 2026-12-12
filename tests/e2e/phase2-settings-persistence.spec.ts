import { test, expect } from '@playwright/test';

const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR;

test.describe('Phase 2 Settings Persistence E2E (Emulators)', () => {
  test('sign in via Auth Emulator, connect Gemini, pick model, save topics & schedule, and survive hard reload', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    page.on('pageerror', (e) => console.log('[PAGEERROR]', e.message));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();

    const testEmail = `e2e-${Date.now()}@paperpilot.test`;
    await page.evaluate(async (email) => {
      const fn = (window as unknown as Record<string, (e: string, n?: string) => Promise<unknown>>)
        .__paperpilotEmulatorSignIn;
      if (!fn) throw new Error('Emulator sign-in helper not mounted');
      await fn(email, 'E2E Researcher');
    }, testEmail);

    // First-time user lands on /app/onboarding
    await expect(page).toHaveURL(/\/app\/onboarding/, { timeout: 25_000 });
    await expect(page.getByText(/1\. Connect your Gemini API key/i)).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/phase2-onboarding.png` });
    }

    // Skip onboarding to test Settings directly
    await page.getByRole('button', { name: /Skip for now/i }).click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/phase2-dashboard.png` });
    }

    // Navigate to Settings -> Gemini tab
    await page.goto('/app/settings?tab=gemini');
    await expect(page.getByLabel('Gemini API Key')).toBeVisible({ timeout: 15_000 });

    // Invalid key rejected
    await page.getByLabel('Gemini API Key').fill('INVALID_KEY');
    await page.getByRole('button', { name: /Validate and save/i }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /Invalid Gemini API key/i })
    ).toBeVisible();

    // Save valid key
    await page.getByLabel('Gemini API Key').fill('AIzaSyPlaywrightTestKey5678');
    await page.getByRole('button', { name: /Validate and save/i }).click();
    await expect(page.getByText(/Connected \(••••5678\)/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Gemini 2.5 Flash')).toBeVisible();
    await expect(page.getByText('Gemini 2.5 Pro')).toBeVisible();

    // Select Gemini 2.5 Pro
    await page.getByRole('button', { name: /Gemini 2\.5 Pro/i }).click();
    await expect(page.getByText(/Model saved: gemini-2\.5-pro/i)).toBeVisible();

    // Test connection
    await page.getByRole('button', { name: /Test connection/i }).click();
    await expect(page.getByText(/ms · gemini-2\.5-pro/i)).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/phase2-settings-gemini.png` });
    }

    // Hard reload and assert Gemini key status & selected model persist
    await page.reload();
    await expect(page.getByText(/Connected \(••••5678\)/i)).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole('button', { name: /Gemini 2\.5 Pro/i }).getByText('Selected')
    ).toBeVisible();

    // Research Topics tab
    await page.getByRole('tab', { name: /Research Topics/i }).click();
    await page.getByLabel('New research keyword').fill('speculative decoding');
    await page.getByLabel('Keyword weight').selectOption('5');
    await page.getByRole('button', { name: /^Add$/i }).first().click();
    await page.getByRole('button', { name: /Computer Vision \(cs\.CV\)/i }).click();
    await page.getByRole('button', { name: /Save Research Topics/i }).click();
    await expect(page.getByText('Research topics saved')).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/phase2-settings-topics.png` });
    }

    // Hard reload and assert topics persist
    await page.reload();
    await expect(page.getByText('speculative decoding')).toBeVisible({ timeout: 15_000 });

    // Schedule tab
    await page.getByRole('tab', { name: /Schedule/i }).click();
    await page.getByLabel('Enable daily digest schedule').click();
    await page.getByLabel('Daily Run Time').fill('09:45');
    await page.getByLabel(/Papers to deeply read/i).fill('7');
    await page.getByRole('button', { name: /Save Schedule/i }).click();
    await expect(page.getByText('Digest schedule saved')).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/phase2-settings-schedule.png` });
    }

    // Hard reload and assert schedule persists
    await page.reload();
    await expect(page.getByLabel('Daily Run Time')).toHaveValue('09:45', { timeout: 15_000 });
    await expect(page.getByLabel(/Papers to deeply read/i)).toHaveValue('7');
    await expect(page.getByLabel('Enable daily digest schedule')).toHaveAttribute(
      'data-state',
      'checked'
    );
  });
});
