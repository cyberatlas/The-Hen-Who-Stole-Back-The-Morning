import { expect, test, type Page } from '@playwright/test';
import { layout as coop } from '../../src/rooms/coop/layout';
import { places } from '../../src/rooms/mornings/places';
import { field } from '../../src/rooms/stubble/layout';
import { NOTHING_YET, type ChapterOne } from '../../src/story/chapterOne';
import type { ChapterTwo } from '../../src/story/chapterTwo';

const KEY = 'hen-save:/';

async function ready(page: Page) {
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
}

/** "Start again" waits four seconds for its second tap. A machine that draws slowly can take longer than that between two, so it stops drawing. */
const holdStill = (page: Page) => page.evaluate(() => window.__game!.pause(true));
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
  await holdStill(page);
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

const ALL_OF_CHAPTER_ONE = { door: true, lantern: true, rake: true, wick: true, metSoot: true, soot: true, oil: true, jarInLamp: true, lampLit: true };

const savedField = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.parts.chapter2 as ChapterTwo | undefined, KEY);
const inField = (page: Page) => page.evaluate(() => window.__game!.field());

/** Puts a save there once, so that what the game writes afterwards survives a reload. */
async function leaveASave(page: Page, two: Partial<ChapterTwo>) {
  const save = JSON.stringify({ version: 1, parts: {
    chapter1: { ...NOTHING_YET, up: true, told: true, ...ALL_OF_CHAPTER_ONE },
    chapter2: two,
  } });
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem('left')) localStorage.setItem(key, value);
    sessionStorage.setItem('left', 'yes');
  }, [KEY, save]);
}

test('a reload in the field carries on there, with what was scratched out still scratched out', async ({ page }) => {
  test.slow();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await leaveASave(page, { gate: true });
  await page.goto('/?test=1');
  await ready(page);
  // She takes her lantern. The way under the gate is still dug, so a peck takes her through.
  await page.keyboard.press('e');
  await skip(page, 1);
  expect((await state(page)).maude.holding).toBe('lantern');
  await page.evaluate(() => window.__game!.stand(1.818, -23.6, Math.PI));
  await skip(page, 1);
  await page.keyboard.press('e');
  await skip(page, 6);
  expect(await inField(page)).toMatchObject({ maude: { holding: 'lantern' } });
  const [first] = field.buried;
  await page.evaluate(([x, z]) => window.__game!.standInField(x, z + 0.8), [first.x, first.z]);
  await page.keyboard.down('e');
  await skip(page, 5);
  await page.keyboard.up('e');
  await skip(page, 1);
  expect((await inField(page))!.trail.found).toContain('first');
  expect(await savedField(page)).toMatchObject({ there: true, gate: true, crossing: { found: ['first'] } });

  await page.reload();
  await ready(page);
  await skip(page, 2);
  expect(await inField(page)).toMatchObject({ asleep: false, maude: { holding: 'lantern' }, trail: { found: ['first'] } });

  // Home by the fence, she is at the gate where she went under, and a reload there stays at home.
  await page.evaluate(() => window.__game!.standInField(0, 1.2));
  await skip(page, 1);
  await page.keyboard.press('e');
  await skip(page, 6);
  expect(await inField(page)).toBeNull();
  expect(await state(page)).toMatchObject({ room: 'yard', maude: { holding: 'lantern' } });
  expect(await savedField(page)).toMatchObject({ there: false, crossing: { found: ['first'] } });
  await page.reload();
  await ready(page);
  await skip(page, 2);
  expect(await inField(page)).toBeNull();
  expect(problems).toEqual([]);
});

test('the title leads back into the field, past the ice if the Owl is asleep', async ({ page }) => {
  test.slow();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  const crossing = { safe: 3, found: ['first', 'bank', 'second'], straw: { x: 1.6, z: -55 }, ice: '', shown: 1.1, shownFrom: 12, tins: [2, 1, 3], asleep: true, caught: 1 };
  await leaveASave(page, { there: true, gate: true, crossing });
  await page.goto('/?test=1&opening=1');
  await ready(page);
  await expect(page.locator('.invitation')).toContainText('carry on');
  await page.keyboard.press('ArrowUp');
  await skip(page, 8);
  const now = (await inField(page))!;
  expect(now).toMatchObject({ asleep: true, maude: { holding: 'lantern' }, tins: { off: [0, 0, 0] }, trail: { found: ['first', 'bank', 'second'] } });
  expect(now.maude.z).toBeLessThan(-55);
  expect(Math.max(Math.abs(now.onScreen.x), Math.abs(now.onScreen.y))).toBeLessThan(0.9);
  await photograph(page, 'field');

  // Once she reaches the creek the chapter is done, and a reload wakes her at home.
  await page.evaluate((z) => window.__game!.standInField(0, z), field.creek.z + 1.5);
  await skip(page, 25);
  expect(await savedField(page)).toMatchObject({ there: false, finished: true, crossing: null });
  await page.reload();
  await ready(page);
  await page.keyboard.press('ArrowUp');
  await skip(page, 8);
  expect(await inField(page)).toBeNull();
  expect((await state(page)).room).toBe('coop');
  expect(problems).toEqual([]);
});

test('the tall tale starts again after a reload, until it has been told to the end', async ({ page }) => {
  test.slow();
  await leaveASave(page, { gate: true, finished: true });
  const told = () => savedField(page).then((two) => two?.taleTold);
  /** Plays on until one of them says something, or for half a minute, and tells what it was. */
  const listen = () => page.evaluate(() => {
    const game = window.__game!;
    for (let time = 0; time < 30 && game.state().aunties.words.length === 0; time += 0.1) game.skip(0.1);
    return game.state().aunties.words.join(' ');
  });
  await page.goto('/?test=1');
  await ready(page);
  await page.evaluate(() => window.__game!.pause(true));
  const first = await listen();
  expect(first).toContain('We heard all about it.');
  expect(await told()).toBe(false);

  // Cut off half way, they begin again. A browser that draws slowly may already be on a later card.
  await page.reload();
  await ready(page);
  expect(await listen()).not.toBe('');
  expect(await told()).toBe(false);
  await photograph(page, 'tale');
  await skip(page, 30);
  expect(await told()).toBe(true);

  await page.reload();
  await ready(page);
  await skip(page, 3);
  expect((await state(page)).aunties.words).toEqual([]);
});

test('painted eggs stay found, and the shelf stays lit, until she starts again', async ({ page }) => {
  test.slow();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await leaveASave(page, {});
  const savedEggs = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.parts.mornings, KEY);
  const atHerEgg = async () => {
    await page.evaluate(([x, z]) => window.__game!.stand(x, z + 1.05, Math.PI), [soots.x, soots.z]);
    await skip(page, 1);
    await page.keyboard.press('e');
    await skip(page, 0.5);
  };
  const [dx, , dz] = coop.door.position;
  const soots = { x: dx + places.yard[0].at.x, z: dz + places.yard[0].at.z };
  await page.goto('/?test=1');
  await ready(page);
  await atHerEgg();
  expect((await state(page)).mornings.open).toBe('soot');
  // Hers as soon as it opens, though the page goes before she has shut it.
  expect(await savedEggs()).toEqual({ found: ['soot'], shelved: [] });

  await page.reload();
  await ready(page);
  expect((await state(page)).mornings).toMatchObject({ open: null, found: ['soot'], shelved: [], lit: 0 });
  // It is not in the tire any more.
  await atHerEgg();
  expect((await state(page)).mornings.open).toBeNull();
  await page.evaluate(([x, z]) => window.__game!.stand(x, z + 0.95, Math.PI), [coop.eggShelf.position[0], coop.eggShelf.position[2]]);
  await skip(page, 2);
  await page.keyboard.press('e');
  await skip(page, 3);
  expect(await savedEggs()).toEqual({ found: ['soot'], shelved: ['soot'] });

  await page.goto('/?test=1&opening=1');
  await ready(page);
  expect((await state(page)).mornings).toMatchObject({ shelved: ['soot'], lit: 1 });
  await holdStill(page);
  const button = page.locator('.start-again');
  await button.click();
  const reloaded = page.waitForEvent('load');
  await button.click();
  await reloaded;
  await ready(page);
  expect((await state(page)).mornings).toMatchObject({ found: [], shelved: [], lit: 0 });
  expect(await savedEggs()).toBeUndefined();

  // A look at all the eggs leaves the save alone.
  await page.goto('/?test=1&eggs=1');
  await ready(page);
  await skip(page, 2);
  expect((await state(page)).mornings.found).toHaveLength(4);
  expect(await savedEggs()).toBeUndefined();
  expect(problems).toEqual([]);
});
