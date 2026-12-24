import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setViewportSize({ width, height });
  await page.goto('/?test=1&opening=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

const rising = (page: Page) => page.evaluate(() => window.__game!.state().maude.rising);

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
] as const) {
  test(`Maude sits, stands up on her potato and jumps down, ${name}`, async ({ page }) => {
    const problems = await open(page, width, height);
    for (const [moment, seconds, beat] of [
      ['sitting', -1, 'sitting'], ['potato', 2.3, 'potato'], ['standing', 3.7, 'stand'], ['leap', 4.2, 'leap'], ['look-back', 5.5, 'lookBack'],
    ] as const) {
      const frame = await page.evaluate((at) => {
        window.__game!.holdRise(at);
        return window.__game!.state().frame;
      }, seconds);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame);
      expect(await rising(page)).toBe(beat);
      const { x, y } = await page.evaluate(() => window.__game!.state().maudeOnScreen);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(0.7);
      await page.screenshot({ path: `screenshots/potato-${moment}-${name}.png` });
    }
    expect(problems).toEqual([]);
  });
}

test('the whole opening: a tap, his crows, her getting up, a hint, and she walks', async ({ page }) => {
  // Small, because test machines draw slowly.
  const problems = await open(page, 360, 250);
  const hint = page.locator('.walk-hint');
  const reginald = () => page.evaluate(() => window.__game!.state().reginald.beat);
  // Played out in real time this takes GitHub's machines over two minutes.
  const skip = (seconds: number) => page.evaluate((time) => window.__game!.skip(time), seconds);
  await expect(page.locator('.invitation')).toBeVisible();
  await expect(hint).toBeHidden();
  // Nothing starts without the player.
  await skip(5);
  expect([await reginald(), await rising(page)]).toEqual([null, 'sitting']);

  await page.mouse.click(340, 230);
  await expect(page.locator('.invitation')).toHaveCount(0, { timeout: 30_000 });
  await page.waitForFunction(() => window.__game!.state().reginald.beat !== null, undefined, { timeout: 60_000 });
  const beats: (string | null)[] = [];
  for (let i = 0; i < 60 && (await rising(page)) === 'sitting'; i++) {
    beats.push(await reginald());
    await skip(0.5);
  }
  // She waits for his very last line.
  expect(beats).toContain('crowLouder');
  expect(beats).toContain('mutter');
  expect(await reginald()).toBeNull();
  await skip(8);
  expect(await rising(page)).toBeNull();
  await expect(hint).toHaveText('WASD or arrow keys to walk');

  const { x } = await page.evaluate(() => window.__game!.state().maude);
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction((from) => window.__game!.state().maude.x > from + 0.6, x, { timeout: 40_000 });
  await page.keyboard.up('ArrowRight');
  await expect(hint).toBeHidden();
  expect(problems).toEqual([]);
});

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone-sideways', 844, 390],
] as const) {
  test(`the walking hint lies under the left thumb, ${name}`, async ({ page }) => {
    const problems = await open(page, width, height);
    await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: width - 5, clientY: 5 });
    await page.evaluate(() => window.__game!.holdRise(5.5));
    const hint = page.locator('.walk-hint');
    await expect(hint).toHaveText('Drag here to walk', { timeout: 30_000 });
    await expect(hint).toBeVisible({ timeout: 30_000 });
    // The first slip would sit beside it only because the test skipped the tap.
    await page.locator('.invitation').evaluateAll((slips) => slips.forEach((slip) => slip.remove()));
    const box = (await hint.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width / 2);
    await page.screenshot({ path: `screenshots/walk-hint-${name}.png` });
    expect(problems).toEqual([]);
  });
}
