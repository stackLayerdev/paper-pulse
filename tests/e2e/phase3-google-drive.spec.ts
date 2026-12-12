import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    __paperpilotEmulatorSignIn?: (email?: string, displayName?: string) => Promise<void>;
  }
}

test('Google Drive connect persists across hard reload and disconnects cleanly', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/login');
  await page.waitForFunction(() => typeof window.__paperpilotEmulatorSignIn === 'function');
  await page.evaluate(async () => {
    await window.__paperpilotEmulatorSignIn?.('drive-e2e@example.com', 'Drive E2E User');
  });

  await page.goto('/app/settings?tab=drive');
  await expect(page.getByText('Google Drive Export')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Google Drive' })).toBeVisible();

  await page.getByRole('button', { name: 'Connect Google Drive' }).click();

  await page.waitForURL(/\/app\/settings\?tab=drive/);
  await expect(page.getByText('Connected to Google Drive')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('drive-user@example.com')).toBeVisible();
  await expect(page.getByText('PaperPilot Reports', { exact: true })).toBeVisible();

  // Hard reload and verify persistence
  await page.reload();
  await expect(page.getByText('Connected to Google Drive')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('drive-user@example.com')).toBeVisible();
  await page.screenshot({
    path: 'C:/Users/Atina/.gemini/antigravity/brain/f62197a9-6854-4710-bd09-5bd338a7e2d6/phase3-settings-drive-connected.png',
    fullPage: true,
  });

  // Disconnect
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('button', { name: 'Connect Google Drive' })).toBeVisible({
    timeout: 15_000,
  });
});
