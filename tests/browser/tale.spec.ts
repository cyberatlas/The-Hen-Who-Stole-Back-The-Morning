import { expect, test } from '@playwright/test';
import { auntieLines } from '../../src/story/auntieLines';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone-sideways', 844, 390]] as const) {
  test(`the Aunties tell her the tall tale, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => {
      window.__game!.pause(true);
      window.__game!.comeHome();
      window.__game!.skip(1.6);
    });
    const words = () => page.evaluate(() => window.__game!.state().aunties.words);
    for (const { lines, shows } of auntieLines.stubble) {
      expect(await words()).toEqual(lines);
      const frame = await page.evaluate(() => {
        window.__game!.draw();
        return window.__game!.state().frame;
      });
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/tale-${shows}-${name}.png` });
      const box = (await page.locator('.card:visible').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      await page.evaluate(() => window.__game!.skip(3.65));
    }
    // Once is enough.
    await page.evaluate(() => window.__game!.skip(3));
    expect(await words()).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test('the address for hearing the tale again starts it by itself', async ({ page }) => {
  await page.goto('/?test=1&home=1');
  await page.waitForFunction(() => window.__game?.state().aunties.speaker === 'dot', undefined, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__game!.state().aunties.words)).toEqual(auntieLines.stubble[0].lines);
});
