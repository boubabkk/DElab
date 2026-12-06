import { test, expect } from './fixtures.js';

const ROUTES = [
  ['projects', 'Projects that get you hired'],
  ['transit', 'Montréal Transit Reliability'],
  ['book', 'Reliable, Scalable, and Maintainable Applications'],
  ['challenges', 'The dashboard shows the wrong delays'],
  ['sql', 'Learn it, see it, solve it'],
  ['practice', 'Price range'],
  ['workspace', 'How apps talk to databases']
];

test.describe('every screen', () => {
  for (const [route, heading] of ROUTES) {
    test(`${route} loads with the styled side menu`, async ({ page }) => {
      await page.goto('#/' + route);
      await expect(page.getByText(heading).first()).toBeVisible();
      const nav = page.locator('nav.nav');
      await expect(nav).toBeVisible();
      expect(await nav.evaluate((n) => getComputedStyle(n).flexDirection)).toBe('column');
      expect(await nav.evaluate((n) => getComputedStyle(n).backgroundColor)).toBe('rgb(17, 24, 39)');
      expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Inter');
      await expect(nav.locator('a.nav-link.on')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    });
  }
});

test('the side menu navigates between all screens', async ({ page }) => {
  await page.goto('#/projects');
  for (const [route, heading] of ROUTES) {
    await page.locator(`nav a.nav-link[href="#/${route}"]`).click();
    await expect(page).toHaveURL(new RegExp('#/' + route + '$'));
    await expect(page.getByText(heading).first()).toBeVisible();
    await expect(page.locator(`nav a.on[href="#/${route}"]`)).toBeVisible();
  }
});

test('SQL practice: run and submit a query on real PostgreSQL', async ({ page }) => {
  await page.goto('#/practice');
  await expect(page.getByText('PostgreSQL ready')).toBeVisible({ timeout: 45000 });
  await page.locator('textarea').fill('SELECT product_id, name, price FROM products WHERE price BETWEEN 20 AND 50 ORDER BY price, product_id;');
  await page.getByRole('button', { name: 'Run code' }).click();
  await expect(page.getByText(/6 rows/)).toBeVisible();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await page.locator('textarea').fill('SELECT product_id FROM products;');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Not yet', { exact: true })).toBeVisible();
});

test('SQL practice: hints, solution and question pages', async ({ page }) => {
  await page.goto('#/practice');
  await page.getByRole('button', { name: 'Hint 1 of 4' }).click();
  await expect(page.getByRole('button', { name: 'Hint 2 of 4' })).toBeVisible();
  await page.locator('button', { hasText: /^3$/ }).click();
  await expect(page.getByText('Question 3 of 10').first()).toBeVisible();
  await page.getByRole('button', { name: /Next question/ }).click();
  await expect(page.getByText('Question 4 of 10').first()).toBeVisible();
});

test('Book: concept tabs, figure slider and chapter switching', async ({ page }) => {
  await page.goto('#/book');
  const p99 = page.getByText(/^p99 = #99: \d+ ms$/);
  const before = await p99.textContent();
  await page.locator('input[type=range]').first().fill('15');
  await expect(p99).not.toHaveText(before);
  await page.getByRole('button', { name: /Describing Performance/ }).click();
  await page.getByRole('tab', { name: 'Interview angle' }).click();
  await expect(page.getByText(/^Q: "How would you define an SLA/)).toBeVisible();
  await page.getByRole('button', { name: /Storage and Retrieval/ }).click();
  await expect(page.getByRole('heading', { name: 'Build a log-structured key-value store' })).toBeVisible();
  await page.getByRole('button', { name: 'Append next write' }).click();
  await expect(page.getByText('4 entries, append-only')).toBeVisible();
});

test('Book → challenges link opens that chapter, and a challenge can be solved', async ({ page }) => {
  await page.goto('#/book');
  await page.getByRole('button', { name: /Storage and Retrieval/ }).click();
  await page.getByRole('link', { name: /Apply it: chapter 3 challenges/ }).click();
  await expect(page).toHaveURL(/#\/challenges\?ch=3/);
  await expect(page.getByRole('heading', { name: 'Make the route report fast' })).toBeVisible();
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText(/0 of 3 tests pass/)).toBeVisible();
  // Blanks are numbered in screen order: index type, columns, date filter.
  await page.locator('select[aria-label="Blank 1"]').selectOption({ label: 'USING btree' });
  await page.locator('select[aria-label="Blank 2"]').selectOption({ label: 'route_id, scheduled_at' });
  await page.locator('select[aria-label="Blank 3"]').selectOption({ label: "scheduled_at >= '2026-11-01' AND scheduled_at < '2026-12-01'" });
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText('All 3 tests pass.')).toBeVisible();
  await expect(page.getByText('Interview round')).toBeVisible();
});

test('SQL: lessons, quick check and the animated explainer', async ({ page }) => {
  await page.goto('#/sql');
  await page.getByRole('button', { name: /Top n per group/ }).click();
  await expect(page.locator('#lessonTitle')).toHaveText('Top n per group');
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page.getByText(/^Correct\./)).toBeVisible();
  await expect(page.getByText(/1 of 17 lessons learned/)).toBeVisible();
  await page.getByRole('tab', { name: 'INNER JOIN' }).click();
  await page.getByRole('button', { name: /Next/ }).first().click();
  await page.getByRole('button', { name: 'SQL Server' }).click();
  await expect(page.getByText('Example · SQL Server')).toBeVisible();
});

test('Projects: tabs, why-tool cards, eras and the saved checklist', async ({ page }) => {
  await page.goto('#/projects');
  await page.getByRole('tab', { name: /SQL Server → Lakehouse with CDC/ }).click();
  await page.getByRole('button', { name: /Kafka \(Redpanda locally\)/ }).click();
  await expect(page.getByText(/durable, partitioned, replayable log/)).toBeVisible();
  await page.getByRole('button', { name: /Hadoop and the first data lakes/ }).click();
  await expect(page.getByText(/HDFS on clusters of cheap servers/)).toBeVisible();
  await page.getByRole('button', { name: /Run SQL Server Developer edition in Docker/ }).click();
  await expect(page.getByText('1 of 4 done · saved in this browser')).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: /SQL Server → Lakehouse with CDC/ }).click();
  await expect(page.getByText('1 of 4 done · saved in this browser')).toBeVisible();
});
