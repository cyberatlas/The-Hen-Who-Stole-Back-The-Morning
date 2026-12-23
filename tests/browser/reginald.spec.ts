import { expect, test } from '@playwright/test';

const moments = [
  ['crow', 2, 'crow', 1],
  ['louder', 8, 'crowLouder', 1],
  ['mutter', 12.5, 'mutter', 2],
] as const;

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

    for (const [moment, seconds, beat, lines] of moments) {
      const frame = await page.evaluate((at) => {
        window.__game!.holdCrow(at);
        return window.__game!.state().frame;
      }, seconds);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame);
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

// A small screen, because these play in real time and test machines draw slowly.
for (const [when, tap, heard] of [['before the first tap he is silent', false, 0], ['after a tap his crow can be heard', true, 1]] as const) {
  test(when, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    // Chrome has no audio session, so this stands in for Safari's.
    await page.addInitScript(() => Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } }));
    await page.setViewportSize({ width: 360, height: 250 });
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    if (tap) await page.mouse.click(340, 230);
    expect(await page.evaluate(() => window.__game!.crow())).toBe(true);
    await page.waitForFunction(() => window.__game!.state().reginald.beat === 'crow', undefined, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__game!.state().reginald.heard)).toBe(heard);
    // Asks to be heard in silent mode, but only once there is something to hear.
    expect(await page.evaluate(() => navigator.audioSession!.type)).toBe(tap ? 'playback' : 'auto');
    expect(problems).toEqual([]);
  });
}
