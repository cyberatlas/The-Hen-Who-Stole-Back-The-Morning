import { expect, test } from '@playwright/test';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-sideways', 844, 390]] as const) {
  test(`a preview says how its tests are going, ${name}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height });
    let state = 'testing';
    // The same build, as if it were a preview.
    await page.route('**/pr-preview/pr-1/**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/tests.json')) return route.fulfill({ json: { build: process.env.VITE_BUILD ?? 'none', state } });
      return route.fulfill({ response: await route.fetch({ url: `${baseURL}${url.pathname.replace('/pr-preview/pr-1', '')}${url.search}` }) });
    });
    await page.goto('/pr-preview/pr-1/?test=1&field=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    const tag = page.getByRole('button', { name: /test|preview/i });
    await expect(tag).toBeVisible();
    await page.screenshot({ path: `screenshots/test-tag-${name}.png` });
    state = 'failed';
    await tag.click();
    await expect(tag).toHaveText('A test failed');
  });
}
