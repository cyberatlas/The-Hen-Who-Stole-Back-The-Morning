import { expect, test, type Page } from '@playwright/test';

const state = (page: Page) => page.evaluate(() => window.__game!.state());
const skip = (page: Page, seconds: number) => page.evaluate((time) => window.__game!.skip(time), seconds);

async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

/** Presses the key, plays on and lets go, all in one go, so that a slow machine makes no tap into a hold. */
const peck = (page: Page, held: number, after: number) => page.evaluate(([down, up]) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
  window.__game!.skip(down);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
  window.__game!.skip(up);
}, [held, after]);

async function picture(page: Page, name: string): Promise<void> {
  const { frame } = await state(page);
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: `screenshots/${name}.png` });
}

test('holding Peck digs down to the ground, and something silly turns up', async ({ page }) => {
  const problems = await open(page);
  // Sounds only count once the player has touched something.
  await page.keyboard.press('Shift');
  await page.evaluate(() => window.__game!.stand(1.8, -14, Math.PI));
  await skip(page, 0.5);
  const before = await state(page);
  await peck(page, 0.1, 0.8);
  expect((await state(page)).digging).toMatchObject({ hollows: 0, flying: 0 });

  await peck(page, 1.4, 0.1);
  expect((await state(page)).digging.flying).toBeGreaterThan(0);
  await picture(page, 'scratch-begun');
  await peck(page, 3, 0.8);
  const after = await state(page);
  expect(after.digging).toMatchObject({ hollows: 1, found: ['worm'] });
  expect(after.maude.scratching).toBe(false);
  // She stands in what she has dug.
  expect(after.maude.y).toBeCloseTo(before.maude.y - after.digging.down, 2);
  expect(after.digging.down).toBeGreaterThan(0.12);
  expect(after.noises).toContain('scratchSnow');
  await picture(page, 'scratch-dug');
  expect(problems).toEqual([]);
});

test('with the lantern in her beak a hold digs, and a tap puts it down', async ({ page }) => {
  const problems = await open(page);
  await page.evaluate(() => window.__game!.stand(3, -3, Math.PI));
  await peck(page, 0.1, 1);
  expect((await state(page)).maude.holding).toBe('lantern');
  await page.evaluate(() => window.__game!.stand(4, -10, Math.PI));
  await peck(page, 3, 0.8);
  expect(await state(page)).toMatchObject({ maude: { holding: 'lantern' }, digging: { hollows: 1 } });
  await picture(page, 'scratch-lantern');
  await peck(page, 0.1, 0.8);
  expect((await state(page)).maude.holding).toBeNull();
  expect(problems).toEqual([]);
});

test('a thumb that rests on the Peck button scratches until it comes up', async ({ page }) => {
  const problems = await open(page);
  await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 1100, clientY: 5 });
  await page.evaluate(() => window.__game!.stand(1.8, -14, Math.PI));
  const button = page.getByRole('button', { name: 'Peck' });
  await expect(button).toBeVisible();
  const scratching = await page.evaluate(() => {
    const peckButton = document.querySelector('.peck')!;
    const touch = { pointerType: 'touch', pointerId: 8, bubbles: true, cancelable: true };
    const { skip: play, state: now } = window.__game!;
    peckButton.dispatchEvent(new PointerEvent('pointerdown', touch));
    play(1.5);
    const held = now().maude.scratching;
    // Off the paper by now, and another finger coming up doesn't count.
    window.dispatchEvent(new PointerEvent('pointerup', { ...touch, pointerId: 9 }));
    play(1);
    const still = now().maude.scratching;
    window.dispatchEvent(new PointerEvent('pointerup', touch));
    play(0.8);
    return [held, still, now().maude.scratching];
  });
  expect(scratching).toEqual([true, true, false]);
  expect(problems).toEqual([]);
});
