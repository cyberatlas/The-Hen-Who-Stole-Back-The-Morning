import { expect, test, type Page } from '@playwright/test';

const state = (page: Page) => page.evaluate(() => window.__game!.state());
const skip = (page: Page, seconds: number) => page.evaluate((time) => window.__game!.skip(time), seconds);

async function open(page: Page, address: string, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setViewportSize({ width, height });
  await page.goto(address);
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

/** Skipped time is not drawn, so wait for a new picture. */
async function picture(page: Page, name: string): Promise<void> {
  const { frame } = await state(page);
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: `screenshots/${name}.png` });
}

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone-sideways', 844, 390],
] as const) {
  test(`once she is up, the Aunties tell her about the porch lamp, ${name}`, async ({ page }) => {
    const problems = await open(page, '/?test=1&opening=1', width, height);
    await page.mouse.click(width / 2, height - 10);
    await expect(page.locator('.invitation')).toHaveCount(0, { timeout: 30_000 });
    // Through Reginald's scene and off the potato.
    for (let i = 0; i < 100 && (await state(page)).aunties.speaker === null; i++) await skip(page, 0.5);
    await skip(page, 2);
    const { aunties, reginald, maudeOnScreen } = await state(page);
    expect(reginald.beat).toBeNull();
    expect(aunties).toEqual({ speaker: 'fern', words: ['The porch lamp’s gone out.', 'It never goes out.'] });
    expect(Math.abs(maudeOnScreen.y)).toBeLessThan(1);
    await picture(page, `aunties-${name}`);
    const box = (await page.locator('.card:visible').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(problems).toEqual([]);
  });
}

test('they answer a peck at the roost, and go quiet when she sits in her old nest box', async ({ page }) => {
  const problems = await open(page, '/?test=1', 1180, 820);
  await page.evaluate(() => {
    window.__game!.greet();
    window.__game!.skip(20);
    window.__game!.stand(-1.9, -1.9, Math.PI);
    window.__game!.skip(0.2);
  });
  expect((await state(page)).aunties.speaker).toBeNull();
  await page.keyboard.press('KeyE');
  await skip(page, 2);
  expect((await state(page)).aunties.words).toEqual(['Well? The porch lamp', 'won’t look at itself.']);
  await picture(page, 'aunties-poked');

  await page.evaluate(() => window.__game!.stand(-2.3, -0.15, -Math.PI / 2));
  await page.keyboard.press('Space');
  await skip(page, 3);
  let now = await state(page);
  expect(now.maude).toMatchObject({ on: 'oldNest', sitting: true });
  expect(now.aunties.speaker).toBeNull();
  expect(now.music.playing).toBe(false);
  await skip(page, 3);
  now = await state(page);
  expect(now.aunties.words).toEqual(['So.']);
  await picture(page, 'old-nest');
  expect(problems).toEqual([]);
});
