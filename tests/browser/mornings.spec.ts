import { expect, test } from '@playwright/test';
import { layout } from '../../src/rooms/coop/layout';
import { mornings } from '../../src/story/mornings';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone-sideways', 844, 390]] as const) {
  test(`every painted egg opens, and the shelf at home lights up, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1&eggs=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__game!.pause(true));
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const eggs = () => page.evaluate(() => window.__game!.state().mornings);
    const peck = async () => {
      await page.keyboard.press('e');
      await skip(0.8);
    };
    const photograph = async (what: string) => {
      const frame = await page.evaluate(() => {
        window.__game!.draw();
        return window.__game!.state().frame;
      });
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/mornings-${what}-${name}.png` });
    };
    const [x, , z] = layout.eggShelf.position;
    await page.evaluate(([to, from]) => window.__game!.stand(to, from, Math.PI), [x, z + 0.95]);
    await skip(2);
    await photograph('shelf-dark');
    await peck();
    await skip(6);
    expect(await eggs()).toMatchObject({ shelved: mornings.map((one) => one.name), lit: mornings.length });
    await photograph('shelf');

    // A peck at the full shelf opens them again, one after another.
    for (const { name: whose, lines } of mornings) {
      await peck();
      // Too soon: the peck that opened it must not shut it.
      await peck();
      expect((await eggs()).open).toBe(whose);
      await skip(3);
      const slip = page.locator('.remembered');
      await expect(slip).toContainText(lines[1]);
      const box = (await slip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      await expect(page.locator('.controls')).toBeHidden();
      await photograph(whose);
      // A tap shuts it as well.
      if (whose === 'owl') await page.mouse.click(width / 2, height / 3);
      else await page.keyboard.press('e');
      await skip(0.4);
      expect((await eggs()).open).toBeNull();
    }
    await expect(page.locator('.controls')).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('an empty shelf gets an answer from the Aunties', async ({ page }) => {
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  const said = await page.evaluate(([x, z]) => {
    const game = window.__game!;
    game.pause(true);
    game.greet();
    game.skip(30);
    game.stand(x, z + 0.95, Math.PI);
    game.skip(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    game.skip(0.1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    game.skip(1);
    return game.state().aunties.words;
  }, [layout.eggShelf.position[0], layout.eggShelf.position[2]]);
  expect(said).toEqual(['That’s where we keep', 'the mornings.']);
});
