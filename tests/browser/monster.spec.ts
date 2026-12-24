import { expect, test } from '@playwright/test';

const DOOR = { x: 1.818, z: -4.09 };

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
    await stand(0, -3.4, 2.7);
    expect((await state()).wick).toMatchObject({ state: 'hiding', words: ['Psst! No closer, red hen!', 'It’s a monster. It has hands.'] });
    await photograph('psst');
    await stand(3.5, -6.1, 2.2);
    const close = (await state()).monster.size;
    expect(close).toBeGreaterThan(2.4);
    await photograph('big');

    // Left further back, the lantern makes it small.
    await stand(1.8, -4.9, 2.6);
    await peck();
    await stand(3.2, -6.4, 2.2);
    await skip(4);
    expect((await state()).monster.size).toBeLessThan(1.6);
    await photograph('small');
    await peck();
    expect((await state()).monster.unmasked).toBe(true);
    await photograph('gloves');
    await stand(1.4, -5.4, 0.5);
    await skip(4);
    expect((await state()).wick.state).toBe('free');
    await photograph('wick');
    expect(problems).toEqual([]);
  });
}
