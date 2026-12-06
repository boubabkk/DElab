import { test, expect } from './fixtures.js';

const worldTransform = (page) => page.locator('.ws-root div[style*="transform-origin"]').first().evaluate((el) => el.style.transform);

test.describe('SQL workspace', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('#/workspace');
    await expect(page.getByRole('heading', { level: 1, name: 'How apps talk to databases' })).toBeVisible();
  });

  test('steps forward and back with buttons and dots', async ({ page }) => {
    await expect(page.getByText('Step 1 of 7').first()).toBeVisible();
    await page.getByRole('button', { name: /Next step/ }).click();
    await expect(page.getByRole('heading', { name: 'The app sends one SQL query' })).toBeVisible();
    await page.getByRole('button', { name: 'Step 4: WHERE removes what the page cannot show' }).click();
    await expect(page.getByText('4 rows pass · 4 filtered')).toBeVisible();
    await page.getByRole('button', { name: /Previous step/ }).click();
    await expect(page.getByText('Step 3 of 7').first()).toBeVisible();
  });

  test('keyboard shortcuts work when the workspace has focus', async ({ page }) => {
    await page.locator('.ws-root').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('Step 3 of 7').first()).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByText('Step 2 of 7').first()).toBeVisible();
    await page.keyboard.press('[');
    await expect(page.getByRole('navigation', { name: 'Workspace lessons' })).toHaveCount(0);
    await page.keyboard.press('[');
    await expect(page.getByRole('navigation', { name: 'Workspace lessons' })).toBeVisible();
    await page.keyboard.press('/');
    await expect(page.getByRole('dialog', { name: 'Search lessons' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search lessons' })).toHaveCount(0);
  });

  test('autoplay walks to the end and the store page fills with product cards', async ({ page }) => {
    await page.getByRole('button', { name: 'Step 6: SELECT name, price: only what the page shows' }).click();
    await page.getByRole('button', { name: 'Autoplay' }).click();
    await expect(page.getByText('Step 7 of 7').first()).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
    await expect(page.getByText('Notebook set').last()).toBeVisible();
    await expect(page.locator('.ws-root').getByText('$12.00')).toBeVisible();
  });

  test('search opens a step in another lesson', async ({ page }) => {
    await page.getByRole('button', { name: /Search lessons and steps/ }).click();
    await page.locator('#ws-search').fill('having');
    await page.getByRole('button', { name: /HAVING filters groups, not rows/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /GROUP BY and HAVING/ })).toBeVisible();
    await expect(page.getByText('Step 4 of 5').first()).toBeVisible();
  });

  test('hovering a result row highlights its source rows on the canvas', async ({ page }) => {
    await page.getByRole('button', { name: /GROUP BY and HAVING/ }).click();
    await page.getByRole('button', { name: 'Step 5: ORDER BY spent DESC: the result' }).click();
    const row = page.locator('tbody tr').filter({ hasText: 'Amira' });
    await row.hover();
    const lit = page.locator('.ws-root div[style*="2px inset"]');
    await expect(lit).toHaveCount(4);
    await page.mouse.move(5, 5);
    await expect(lit).toHaveCount(0);
  });

  test('zoom buttons, fit and dragging move the canvas', async ({ page }) => {
    const pct = page.locator('.ws-root').getByText(/^\d+%$/);
    const before = await pct.textContent();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(pct).not.toHaveText(before);
    const t0 = await worldTransform(page);
    const box = await page.locator('.ws-root div[style*="cursor: grab"]').boundingBox();
    await page.mouse.move(box.x + 200, box.y + 400);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 450, { steps: 5 });
    await page.mouse.up();
    expect(await worldTransform(page)).not.toBe(t0);
    await page.getByRole('button', { name: 'Fit' }).click();
    expect(await worldTransform(page)).not.toBe(t0);
  });

  test('finishing a lesson marks it done in the drawer and keeps it after reload', async ({ page }) => {
    await page.getByRole('button', { name: /Step 7: The app renders the rows/ }).click();
    await expect(page.getByRole('button', { name: /How apps talk to databases ✓/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: /How apps talk to databases ✓/ })).toBeVisible();
  });
});
