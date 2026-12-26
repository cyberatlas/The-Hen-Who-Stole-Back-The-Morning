import { expect, test, type Page } from '@playwright/test';
import { NOTHING_YET, type ChapterOne } from '../../src/story/chapterOne';

const KEY = 'hen-save:/';

async function ready(page: Page) {
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
}

const state = (page: Page) => page.evaluate(() => window.__game!.state());
const skip = (page: Page, seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.parts.chapter1 as ChapterOne | undefined, KEY);

async function photograph(page: Page, what: string) {
  const { frame } = await state(page);
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: `screenshots/save-${what}.png` });
}

test('a reload after the opening carries on, and starting again takes two taps', async ({ page }) => {
  test.slow();
  await page.goto('/?test=1&opening=1');
  await ready(page);
  await expect(page.locator('.start-again')).toHaveCount(0);
  await page.keyboard.press('ArrowUp');
  await skip(page, 1);
  expect(await saved(page)).toBeUndefined();
  await skip(page, 40);
  expect(await saved(page)).toMatchObject({ up: true, told: true, door: false });

  await page.reload();
  await ready(page);
  await expect(page.locator('.invitation')).toContainText('carry on');
  await photograph(page, 'title');
  await page.keyboard.press('ArrowUp');
  await skip(page, 8);
  const after = await state(page);
  // No crow, no potato, and the Aunties don't start over.
  expect(after).toMatchObject({ title: 0, room: 'coop', reginald: { beat: null }, aunties: { words: [] } });
  await expect(page.locator('.start-again')).toHaveCount(0);

  await page.reload();
  await ready(page);
  const button = page.locator('.start-again');
  await button.click();
  await expect(button).toHaveText('Tap again to forget');
  // It did not count as the tap that begins.
  await expect(page.locator('.invitation')).toBeVisible();
  const reloaded = page.waitForEvent('load');
  await button.click();
  await reloaded;
  await ready(page);
  await expect(page.locator('.invitation')).toContainText('begin');
  expect(await saved(page)).toBeUndefined();
});

/** Opens the game as somebody left it. */
async function carryOn(page: Page, done: Partial<ChapterOne>) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  const save = JSON.stringify({ version: 1, parts: { chapter1: { ...NOTHING_YET, up: true, told: true, ...done } } });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, save]);
  await page.goto('/?test=1');
  await ready(page);
  await skip(page, 2);
  return problems;
}

test('carrying on half way: the door open, the cat on the truck, the oil still to fetch', async ({ page }) => {
  test.slow();
  const problems = await carryOn(page, { door: true, lantern: true, rake: true, wick: true, metSoot: true, soot: true });
  const now = await state(page);
  expect(now).toMatchObject({ room: 'coop', door: { open: true }, yard: { soot: 'hood', hood: 1, lamp: 'empty' }, monster: { unmasked: true }, wick: { state: 'free' } });
  // Her lantern is in front of her.
  expect(Math.hypot(now.lantern.x - now.maude.x, now.lantern.z - now.maude.z)).toBeLessThan(1.3);
  await photograph(page, 'half-way');
  expect(problems).toEqual([]);
});

test('carrying on after the porch lamp: it is lit, the prints are out and the camera stays with her', async ({ page }) => {
  test.slow();
  const done = { door: true, lantern: true, rake: true, wick: true, metSoot: true, soot: true, oil: true, jarInLamp: true, lampLit: true };
  const problems = await carryOn(page, done);
  const now = await state(page);
  expect(now.yard).toMatchObject({ soot: 'hood', lamp: 'lit', oilSeen: 1 });
  expect(now.yard.prints).toBeGreaterThan(10);
  expect(Math.max(Math.abs(now.maudeOnScreen.x), Math.abs(now.maudeOnScreen.y))).toBeLessThan(0.9);
  expect(await saved(page)).toMatchObject(done);
  await page.evaluate(() => window.__game!.stand(-0.9, -10, Math.PI));
  await skip(page, 3);
  await photograph(page, 'lamp-lit');
  expect(problems).toEqual([]);
});
