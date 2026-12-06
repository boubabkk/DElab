import { test, expect } from './fixtures.js';

for (const route of ['projects', 'book', 'challenges', 'sql', 'practice', 'transit', 'workspace']) {
  test(`${route} fits a phone screen with the top menu`, async ({ page }) => {
    await page.goto('#/' + route);
    await page.waitForTimeout(500);
    const nav = page.locator('nav.nav');
    await expect(nav).toBeVisible();
    expect(await nav.evaluate((n) => getComputedStyle(n).flexDirection)).toBe('row');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
