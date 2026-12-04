import { test as base, expect } from '@playwright/test';

// Every test fails if the page logs an error or throws.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await use(page);
    expect(errors, errors.join('\n')).toEqual([]);
  }
});
export { expect };
