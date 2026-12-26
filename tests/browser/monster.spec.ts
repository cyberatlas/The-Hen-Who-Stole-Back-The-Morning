import { expect, test } from '@playwright/test';
import { placedAt } from '../../src/core/collide';
import { errand } from '../../src/rooms/yard/layout';

const DOOR = { x: 1.818, z: -4.09 };
const { washing } = errand;
/** A spot in front of the sheet, in the yard's measurements: along the line, and out from it. */
function byTheLine(x: number, z: number): [number, number] {
  const spot = placedAt({ x, z }, { x: washing.at[0], z: washing.at[1] }, washing.turn);
  return [spot.x, spot.z];
}
const TO_SHEET = washing.turn + Math.PI;

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844]] as const) {
  test(`the monster on the bedsheet can be unmasked, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    const state = () => page.evaluate(() => window.__game!.state());
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const stand = async (x: number, z: number, heading: number) => {
      await page.evaluate(([sx, sz, turn]) => window.__game!.stand(sx, sz, turn), [DOOR.x + x, DOOR.z + z, heading]);
      await skip(1);
    };
    const peck = async () => {
      await page.keyboard.press('e');
      await skip(1);
    };
    const photograph = async (what: string) => {
      const { frame } = await state();
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/monster-${what}-${name}.png` });
    };

    await page.evaluate(() => window.__game!.stand(3, -3.1, 3.1));
    await peck();
    await stand(1.6, -5.4, 2.4);
    await photograph('from-afar');
    await stand(...byTheLine(-0.35, 4.9), TO_SHEET);
    expect((await state()).wick).toMatchObject({ state: 'hiding', words: ['Psst! No closer, red hen!', 'It’s a monster. It has hands.'] });
    await stand(...byTheLine(-0.6, 2.7), TO_SHEET);
    await skip(3);
    expect((await state()).monster.size).toBeGreaterThan(2);
    await photograph('big');

    // Left further back, the lantern makes it small.
    await stand(...byTheLine(-0.35, 3.9), TO_SHEET);
    await peck();
    await stand(...byTheLine(-0.5, 1.9), TO_SHEET);
    await skip(4);
    expect((await state()).monster.size).toBeLessThan(1.7);
    await photograph('small');
    await peck();
    expect((await state()).monster.unmasked).toBe(true);
    await photograph('gloves');

    // Now she is the giant, and he comes out to say who he is.
    await stand(...byTheLine(-0.2, 2.45), washing.turn + Math.PI / 2);
    await skip(1);
    expect((await state()).monster).toMatchObject({ giant: true });
    await photograph('giant');
    await skip(7);
    expect((await state()).wick).toMatchObject({ state: 'greeting', words: ['I’m Wick. I’m a moth.', 'I live at the porch lamp.'] });
    await photograph('wick');
    await skip(12.5);
    expect((await state()).wick.state).toBe('free');
    expect(problems).toEqual([]);
  });
}
