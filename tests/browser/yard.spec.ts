import { expect, test } from '@playwright/test';

const DOOR = { x: 1.818, z: -4.09 };
/** Where to stand her, measured from the doorway, and which way she faces. */
const SPOTS = [
  ['by-the-coop', -3.4, -5.6, -1.7],
  ['woodpile', -5.2, -12.2, 2],
  ['truck', 2.3, -14.5, 1.8],
  ['porch', -7.4, -20.6, 0.4],
] as const;

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844]] as const) {
  test(`Maude walks out into the yard, ${name}`, async ({ page }) => {
    // The longest walk of all. On a slow GitHub machine it needs over two and a half minutes.
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });

    const photograph = async (what: string) => {
      const { frame } = await page.evaluate(() => window.__game!.state());
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/yard-${what}-${name}.png` });
    };
    const stand = (x: number, z: number, heading: number) =>
      page.evaluate(([sx, sz, turn]) => window.__game!.stand(sx, sz, turn), [DOOR.x + x, DOOR.z + z, heading]);

    // On her own feet from the step into the snow. Up is away from the coop.
    await stand(0, -0.6, Math.PI);
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(() => window.__game!.state().maude.z < -10.5, undefined, { timeout: 90_000 });
    await page.keyboard.up('ArrowUp');
    await photograph('walked');
    const { room, footprints, maudeOnScreen, maude } = await page.evaluate(() => window.__game!.state());
    expect(room).toBe('yard');
    expect(maude.y).toBeLessThan(0);
    expect(footprints).toBeGreaterThan(5);
    expect(Math.max(Math.abs(maudeOnScreen.x), Math.abs(maudeOnScreen.y))).toBeLessThan(0.9);

    for (const [what, x, z, heading] of SPOTS) {
      await stand(x, z, heading);
      await photograph(what);
      const { maudeOnScreen: at } = await page.evaluate(() => window.__game!.state());
      expect(Math.max(Math.abs(at.x), Math.abs(at.y)), what).toBeLessThan(0.9);
    }
    // And home again. The camera turns round for it, and she goes in on the same push.
    await stand(0, -13, 0);
    const walkOn = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    await page.keyboard.down('ArrowDown');
    await walkOn(2.2);
    expect((await page.evaluate(() => window.__game!.state())).looksHome).toBe(true);
    await photograph('towards-home');
    await walkOn(5.5);
    await page.keyboard.up('ArrowDown');
    await photograph('back-inside');
    const inside = await page.evaluate(() => window.__game!.state());
    expect(inside.room).toBe('coop');
    expect(inside.looksHome).toBe(false);
    expect(problems).toEqual([]);
  });
}
