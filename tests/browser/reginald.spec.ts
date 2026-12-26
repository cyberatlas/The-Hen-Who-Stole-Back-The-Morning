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
    await expect(page.locator('.card:visible')).toBeHidden();

    for (const [moment, seconds, beat, lines] of moments) {
      const frame = await page.evaluate((at) => {
        window.__game!.holdCrow(at);
        return window.__game!.state().frame;
      }, seconds);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame);
      const state = await page.evaluate(() => window.__game!.state().reginald);
      expect(state.beat).toBe(beat);
      expect(state.words).toHaveLength(lines);
      const box = (await page.locator('.card:visible').boundingBox())!;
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
    // Silent mode is obeyed unless the player says otherwise.
    expect(await page.evaluate(() => navigator.audioSession!.type)).toBe('ambient');
    expect(problems).toEqual([]);
  });
}

test('the sound tag asks to be heard in silent mode, and takes it back', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } }));
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/?test=1&compare=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  const session = () => page.evaluate(() => navigator.audioSession!.type);
  const tag = page.getByRole('button', { name: /^Sound/ });
  await expect(tag).toHaveText('Sound: follows the bell');
  await page.screenshot({ path: 'screenshots/sound-tag-portrait.png' });
  await tag.click();
  await expect(tag).toHaveText('Sound: always on');
  expect(await session()).toBe('playback');
  await tag.click();
  await expect(tag).toHaveText('Sound: follows the bell');
  expect(await session()).toBe('ambient');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 410, height: 590 } });

  // The game cancels touches so that Safari cannot zoom, which leaves no click to listen for.
  test('a tap on Reginald wakes the sound and starts him, but a drag does not', async ({ page }) => {
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    // Held where he is quiet, with the camera already on him.
    await page.evaluate(() => window.__game!.holdCrow(3));
    await page.waitForTimeout(500);
    const beat = () => page.evaluate(() => window.__game!.state().reginald.beat);
    const held = await beat();
    expect(held).toBe('wait');

    const [x, y] = [270, 258];
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x, y }]);
    await touch('touchMove', [{ x: x + 40, y }]);
    await touch('touchEnd', []);
    expect(await beat()).toBe(held);

    await page.touchscreen.tap(x, y);
    await page.waitForFunction(() => window.__game!.state().reginald.heard === 1, undefined, { timeout: 60_000 });
  });
});

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-sideways', 844, 390]] as const) {
  test(`the opening waits for a tap, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) => (query === '(pointer: coarse)' ? real('all') : real(query));
    });
    await page.goto('/?debug=1');
    await expect(page.locator('#debug')).toContainText('Sound waits for a tap', { timeout: 60_000 });
    // Longer than he used to wait before crowing at nobody.
    await page.waitForTimeout(4000);
    await expect(page.locator('.invitation')).toHaveText('Tap to begin');
    await expect(page.locator('.card:visible')).toBeHidden();
    await page.screenshot({ path: `screenshots/opening-${name}.png` });
  });
}

test('his very first crow can be heard', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 250 });
  await page.goto('/?test=1&opening=1&debug=1');
  await expect(page.locator('#debug')).toContainText('Sound waits for a tap', { timeout: 60_000 });
  await page.mouse.click(340, 230);
  await expect(page.locator('.invitation')).toHaveCount(0);
  // The camera's way in, up to just before he starts: GitHub's machines take a minute over it.
  await page.evaluate(() => window.__game!.skip(3.4));
  await expect(page.locator('.card:visible')).toHaveText('Cock-a-doodle-doo!', { timeout: 60_000 });
  // The second crow comes more than four seconds later, so this one is the first.
  await expect(page.locator('#debug')).toContainText('1 spoken', { timeout: 3000 });
});
