import { expect, test, type Page } from '@playwright/test';
import { errand, farm } from '../../src/rooms/yard/layout';

const DOOR = { x: 1.818, z: -4.09 };

/** A spot in front of the farmhouse, in the yard's measurements. */
function byTheHouse(x: number, z: number): [number, number] {
  const { at, turn } = farm.house;
  return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] - x * Math.sin(turn) + z * Math.cos(turn)];
}

async function open(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  const state = () => page.evaluate(() => window.__game!.state());
  const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
  return {
    problems,
    state,
    skip,
    stand: async (x: number, z: number, heading: number) => {
      await page.evaluate(([sx, sz, turn]) => window.__game!.stand(sx, sz, turn), [DOOR.x + x, DOOR.z + z, heading]);
      await skip(1);
    },
    peck: async () => {
      await page.keyboard.press('e');
      await skip(1);
    },
    photograph: async (what: string) => {
      const { frame } = await state();
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/errand-${what}-${name}.png` });
    },
  };
}

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844]] as const) {
  test(`the yard can be played from the lantern to the gate, ${name}`, async ({ page }) => {
    const { problems, state, skip, stand, peck, photograph } = await open(page, name, width, height);
    // The lantern on its nail by the bales, then out.
    await page.evaluate(() => window.__game!.stand(3, -3.1, 3.1));
    await peck();
    expect((await state()).maude.holding).toBe('lantern');

    await stand(...byTheHouse(0.3, 3.1), Math.PI);
    expect((await state()).yard.words?.[0]).toBe('These are my steps.');
    await photograph('soot');

    // The hood, with the lantern left beside it.
    await stand(2.3, -14.2, 1.9);
    await peck();
    await skip(18);
    expect((await state()).yard).toMatchObject({ hood: 1, soot: 'hood' });
    await photograph('hood');
    await peck();

    // The jar, only there for whoever leaves the lantern beside it.
    await stand(-7.9, -12.2, 1.2);
    await photograph('jar');
    await peck();
    await peck();
    expect((await state()).maude.holding).toBe('oil jar');

    const lamp = byTheHouse(0.1, 1.5);
    await stand(...lamp, 2.6);
    await peck();
    expect((await state()).yard.lamp).toBe('filled');
    await stand(-7.9, -12.2, 1.2);
    await peck();
    expect((await state()).maude.holding).toBe('lantern');
    await stand(...lamp, 2.6);
    await peck();
    expect((await state()).yard.lamp).toBe('lit');
    await skip(3);
    await photograph('lamp');
    await skip(6);
    expect((await state()).music.place).toBe('porch');

    await stand(-4, -17.8, 2.2);
    await photograph('prints');
    expect((await state()).yard.ended).toBe(false);
    await stand(-0.2, -19.5, 3);
    await skip(2);
    await photograph('gate');
    const { yard, rescues } = await state();
    expect(yard.ended).toBe(true);
    expect(rescues).toBe(0);
    expect(problems).toEqual([]);
  });
}

test('Maude freezes in the open, and Reginald brings her and the lantern back', async ({ page }) => {
  const { problems, state, skip, stand, peck, photograph } = await open(page, 'landscape', 1180, 820);
  await page.evaluate(() => window.__game!.stand(3, -3.1, 3.1));
  await peck();
  await stand(errand.waterer.at[0] + 0.9, errand.waterer.at[1] + 0.6, 3);
  expect((await state()).warmth).toBe(1);
  await photograph('waterer');
  // The lantern is left at the far end of the yard.
  await stand(2.5, -7, 2.4);
  await peck();
  expect((await state()).maude.holding).toBeNull();
  await stand(-3.5, -16.5, 2.4);
  await skip(36);
  expect((await state()).warmth).toBeLessThan(0.4);
  await photograph('cold');
  await skip(14);
  await page.waitForFunction(() => window.__game!.state().rescues === 1, undefined, { timeout: 60_000 });
  await skip(8);
  const { warmth, maude, lantern } = await state();
  expect(warmth).toBeGreaterThan(0.9);
  expect(Math.hypot(maude.x - DOOR.x - errand.waterer.at[0], maude.z - DOOR.z - errand.waterer.at[1])).toBeLessThan(1.8);
  expect(Math.hypot(maude.x - lantern.x, maude.z - lantern.z)).toBeLessThan(1);
  await photograph('brought-back');
  expect(problems).toEqual([]);
});
