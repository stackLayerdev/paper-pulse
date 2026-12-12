import { test, expect } from '@playwright/test';

test.describe('Phase 1 Foundation E2E', () => {
  test('landing loads, /login renders, /app redirects to /login when signed out, /app/builder is 404', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Read the papers that matter\. Skip the rest\./i })
    ).toBeVisible();

    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();

    const builderRes = await page.goto('/app/builder');
    expect(builderRes?.status()).toBe(404);
  });

  test('mobile 360px viewport has no horizontal overflow on landing and login', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });

    await page.goto('/');
    const landingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(landingOverflow).toBe(false);

    await page.goto('/login');
    const loginOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(loginOverflow).toBe(false);
  });
});
