import { expect, test, type Page } from '@playwright/test';

/** The doorway: the yard is measured from here. */
const DOOR = { x: 1.818, z: -4.09 };

const state = (page: Page) => page.evaluate(() => window.__game!.state());
const skip = (page: Page, seconds: number) => page.evaluate((time) => window.__game!.skip(time), seconds);

async function open(page: Page, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setViewportSize({ width, height });
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  // Nothing can be heard, and nothing is noted down, before the first tap.
  await page.mouse.click(width - 10, height - 10);
  return problems;
}

async function stand(page: Page, x: number, z: number, heading: number): Promise<void> {
  await page.evaluate(([x, z, heading]) => window.__game!.stand(x, z, heading), [x, z, heading] as const);
  await skip(page, 1);
}

async function press(page: Page, key: string, seconds: number): Promise<void> {
  await page.keyboard.press(key);
  await skip(page, seconds);
}

/** Skipped time is not drawn, so wait for a new picture. */
async function picture(page: Page, name: string): Promise<void> {
  const { frame } = await state(page);
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: `screenshots/${name}.png` });
}

test('the coop answers whatever she pecks at, and Reginald can be talked into another crow', async ({ page }) => {
  const problems = await open(page, 1180, 820);
  await page.evaluate(() => window.__game!.greet());
  await skip(page, 20);
  await stand(page, -0.3, 1.3, -2);
  await press(page, 'KeyE', 1.2);
  let now = await state(page);
  expect(now.noises).toContain('potato');
  expect(now.aunties.words).toEqual(['She’s testing the potato.']);
  expect(now.maude.holding).toBeNull();
  await skip(page, 8);

  await stand(page, 0.7, -1.35, Math.PI);
  await press(page, 'KeyE', 1.2);
  now = await state(page);
  expect(now.reginald.words).toEqual(['I’m resting my voice.', 'It’s had a difficult night.']);
  await picture(page, 'peck-reginald');
  for (let i = 0; i < 3; i++) {
    await skip(page, 6);
    await press(page, 'KeyE', 1);
  }
  let crowed = false;
  for (let i = 0; i < 20 && !crowed; i++) {
    await skip(page, 0.5);
    crowed = (await state(page)).reginald.beat !== null;
  }
  expect(crowed).toBe(true);
  expect(problems).toEqual([]);
});

test('in the yard she sits on the pumpkin, the tire and the log', async ({ page }) => {
  const problems = await open(page, 1180, 820);
  await page.evaluate(() => window.__game!.greet());
  await stand(page, 2.98, -3.1, Math.PI);
  for (const [name, x, z, heading] of [['pumpkin', -7.8, -8.1, -1.8], ['tire', 0.9, -18.1, Math.PI / 2], ['log', -9.6, -14.2, -Math.PI / 2]] as const) {
    await stand(page, DOOR.x + x, DOOR.z + z, heading);
    await press(page, 'Space', 3);
    expect((await state(page)).maude).toMatchObject({ on: name, sitting: true });
    await picture(page, `sit-${name}`);
  }
  expect(problems).toEqual([]);
});

test('held upright, the camera turns to Soot while he talks from the truck', async ({ page }) => {
  const problems = await open(page, 390, 844);
  await stand(page, 3, -3.1, 3.1);
  await press(page, 'KeyE', 1);
  expect((await state(page)).maude.holding).toBe('lantern');
  await stand(page, DOOR.x + 2.3, DOOR.z - 14.2, 1.9);
  await press(page, 'KeyE', 1);
  for (let i = 0; i < 40 && (await state(page)).yard.soot !== 'hood'; i++) await skip(page, 0.5);
  await skip(page, 1.8);
  expect((await state(page)).yard).toMatchObject({ soot: 'hood', words: ['Oh, that’s the stuff.', 'The steps are all yours.'] });
  await picture(page, 'soot-upright');
  // Off to the side of the picture, his card would be pushed up against its edge.
  const box = (await page.locator('.card:visible').boundingBox())!;
  expect(box.x).toBeGreaterThan(20);
  expect(box.x + box.width).toBeLessThan(370);
  expect(problems).toEqual([]);
});
