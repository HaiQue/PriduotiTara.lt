import { expect, test } from '@playwright/test';

test('viešas puslapis ir prisijungimas telefone be horizontalaus slinkimo', async ({ page }) => {
  for (const path of ['/', '/prisijungti', '/registracija']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontalus slinkimas ${path}`).toBeLessThanOrEqual(0);
  }
  await page.goto('/');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Registruotis' })).toBeVisible();
});
