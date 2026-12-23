import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, query: string): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (message) => {
    // Warnings count too: a failed shader often only warns.
    if (['error', 'warning'].includes(message.type()) && !isHarmless(message.text())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('requestfailed', (request) => problems.push(`failed to load ${request.url()}`));
  await page.goto(`/${query}`);
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 5, undefined, { timeout: 60_000 });
  return problems;
}

/** Notes from software drawing on a test machine, which a real device never shows. */
function isHarmless(text: string): boolean {
  return /GPU stall due to ReadPixels|No available adapters|WebGPU is not available, running under WebGL2/.test(text);
}

for (const [name, size] of [
  ['landscape', { width: 1180, height: 820 }],
  ['portrait', { width: 820, height: 1180 }],
] as const) {
  test(`the room loads without console errors, ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await open(page, '?test=1');
    const state = await page.evaluate(() => window.__game!.state());

    expect(state.room).toBe('coop');
    expect(state.lamp.intensity).toBeGreaterThan(0);
    expect(state.lantern.intensity).toBeGreaterThan(0);
    expect(state.lantern.intensity).toBeLessThan(state.lamp.intensity);
    expect(state.camera.y).toBeGreaterThan(0);
    await page.screenshot({ path: `screenshots/room-${name}.png` });
    expect(problems).toEqual([]);
  });
}

test('the game state is hidden outside test mode', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__game)).toBeUndefined();
});
