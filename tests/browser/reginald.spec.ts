import { expect, test, type Page } from '@playwright/test';

const moments = [
  ['crow', 2, 'crow', 1],
  ['louder', 8, 'crowLouder', 1],
  ['mutter', 12.5, 'mutter', 2],
] as const;

/** Waits until the camera has finished turning to him. */
async function cameraSettles(page: Page): Promise<void> {
  let last = '';
  await expect(async () => {
    const { x, y, z } = await page.evaluate(() => window.__game!.state().camera);
    const now = [x, y, z].map((n) => n.toFixed(2)).join();
    const before = last;
    last = now;
    expect(now).toBe(before);
  }).toPass({ intervals: [1000], timeout: 40_000 });
}

for (const [name, size] of [
  ['landscape', { width: 1180, height: 820 }],
  ['portrait', { width: 820, height: 1180 }],
] as const) {
  test(`Reginald crows, and his card stays on screen, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      const harmless = /GPU stall due to ReadPixels|No available adapters|WebGPU is not available, running under WebGL2/;
      if (['error', 'warning'].includes(message.type()) && !harmless.test(message.text())) problems.push(message.text());
    });
    await page.setViewportSize(size);
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await expect(page.locator('.card')).toBeHidden();

    // Before the first tap he crows without a sound, and without an error.
    expect(await page.evaluate(() => window.__game!.crow())).toBe(true);
    await page.waitForFunction(() => window.__game!.state().reginald.beat === 'crow', undefined, { timeout: 30_000 });
    expect(await page.evaluate(() => window.__game!.state().reginald.heard)).toBe(0);

    for (const [moment, seconds, beat, lines] of moments) {
      const frame = await page.evaluate((at) => {
        window.__game!.holdCrow(at);
        return window.__game!.state().frame;
      }, seconds);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame);
      if (moment === 'crow') await cameraSettles(page);
      const state = await page.evaluate(() => window.__game!.state().reginald);
      expect(state.beat).toBe(beat);
      expect(state.words).toHaveLength(lines);
      const box = (await page.locator('.card').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
      await page.screenshot({ path: `screenshots/reginald-${moment}-${name}.png` });
    }
    expect(problems).toEqual([]);
  });
}

test('after a tap, his crow can be heard', async ({ page }) => {
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  await page.mouse.click(20, 20);
  await page.evaluate(() => window.__game!.crow());
  await page.waitForFunction(() => window.__game!.state().reginald.heard > 0, undefined, { timeout: 30_000 });
});
