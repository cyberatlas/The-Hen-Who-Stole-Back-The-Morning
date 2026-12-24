import { expect, test, type Page } from '@playwright/test';

const maude = (page: Page) => page.evaluate(() => window.__game!.state().maude);
const skip = (page: Page, seconds: number) => page.evaluate((time) => window.__game!.skip(time), seconds);

async function open(page: Page, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setViewportSize({ width, height });
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

/** Skipped time is not drawn, so wait for a new picture. */
async function picture(page: Page, name: string): Promise<void> {
  const { frame } = await page.evaluate(() => window.__game!.state());
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: `screenshots/${name}.png` });
}

/** Down the screen from where she starts lies the crate. */
async function walkToCrate(page: Page): Promise<void> {
  for (const key of ['ArrowDown', 'ArrowRight']) await page.keyboard.down(key);
  for (let i = 0; i < 40 && (await maude(page)).x < 1.3; i++) await skip(page, 0.05);
  await page.keyboard.up('ArrowRight');
  for (let i = 0; i < 20 && (await maude(page)).z < 1.95; i++) await skip(page, 0.05);
  await page.keyboard.up('ArrowDown');
}

test('Space hops her onto the crate and a push takes her off, then she sits on the potato', async ({ page }) => {
  const problems = await open(page, 1180, 820);
  await expect(page.locator('.hop')).toBeHidden();
  await walkToCrate(page);
  await page.keyboard.press('Space');
  await skip(page, 0.8);
  expect(await maude(page)).toMatchObject({ on: 'crate', airborne: false });
  // Hollow wood, like the porch.
  expect((await page.evaluate(() => window.__game!.state())).steps).toMatchObject({ landings: 1, last: 'porch' });
  await picture(page, 'hop-crate');

  // Off the far side, and across to the potato.
  for (const key of ['ArrowLeft', 'ArrowUp']) await page.keyboard.down(key);
  for (let i = 0; i < 60 && (await maude(page)).x > 0.4; i++) await skip(page, 0.05);
  await page.keyboard.up('ArrowLeft');
  expect((await maude(page)).on).toBeNull();
  for (let i = 0; i < 40 && (await maude(page)).z > 1.4; i++) await skip(page, 0.05);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Space');
  await skip(page, 3);
  expect(await maude(page)).toMatchObject({ on: 'potato', sitting: true });
  await picture(page, 'sit-potato');
  expect(problems).toEqual([]);
});

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone-sideways', 844, 390],
] as const) {
  test(`the Hop button sits clear above Peck and works, ${name}`, async ({ page }) => {
    const problems = await open(page, width, height);
    await walkToCrate(page);
    await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: width - 5, clientY: 5 });
    const button = page.getByRole('button', { name: 'Hop' });
    await expect(button).toBeVisible();
    await expect(button).toHaveClass(/ready/);
    // It stirs, so measure where it lies rather than where it is drawn.
    const box = (which: string) => page.locator(which).evaluate((element: HTMLElement) => {
      const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = element;
      return { left, top, right: left + offsetWidth, bottom: top + offsetHeight };
    });
    const [hop, peck, corner] = [await box('.hop'), await box('.peck'), await box('.corner')];
    expect(hop.left).toBeGreaterThan(width / 2);
    expect(hop.right).toBeLessThanOrEqual(width);
    // Room between them, so a thumb never presses both.
    expect(peck.top - hop.bottom).toBeGreaterThanOrEqual(23);
    expect(hop.top).toBeGreaterThan(corner.bottom);
    await picture(page, `hop-touch-${name}`);
    await button.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 8 });
    await skip(page, 0.8);
    expect((await maude(page)).on).toBe('crate');
    expect(problems).toEqual([]);
  });
}

test('out in the snow a hop leaves the prints of both feet, and lands with a sound', async ({ page }) => {
  const problems = await open(page, 1180, 820);
  await page.keyboard.press('Shift');
  await page.evaluate(() => window.__game!.stand(1.8, -12, Math.PI));
  await skip(page, 0.5);
  const state = () => page.evaluate(() => window.__game!.state());
  const before = await state();
  // All in one go, or she has landed again before a busy machine looks.
  const inTheAir = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    window.__game!.skip(0.2);
    return window.__game!.state().maude;
  });
  expect(inTheAir).toMatchObject({ airborne: true, on: null });
  expect(inTheAir.y).toBeGreaterThan(before.maude.y + 0.1);
  await skip(page, 0.6);
  const after = await state();
  expect(after.footprints).toBe(before.footprints + 2);
  expect(after.steps).toMatchObject({ landings: before.steps.landings + 1, last: 'snow' });
  expect(after.maude.y).toBeCloseTo(before.maude.y, 3);
  expect(problems).toEqual([]);
});
