import { test, expect } from '@playwright/test';

test.describe('PaperPulse Public & Auth Guard E2E', () => {
  test('landing page renders hero, navigation, and redirects unauthenticated dashboard', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /One Workspace\. Multiple AI Agents\. Unlimited Possibilities\./i,
      })
    ).toBeVisible();

    await expect(page.getByRole('link', { name: 'Get Started' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'API Docs' }).first()).toBeVisible();

    // Navigate to API Docs
    await page.getByRole('link', { name: 'API Docs' }).first().click();
    await expect(page).toHaveURL(/\/api-docs/);
    await expect(page.getByText('/api/agents/execute')).toBeVisible();

    // Unauthenticated /dashboard redirects to /login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();
  });
});
