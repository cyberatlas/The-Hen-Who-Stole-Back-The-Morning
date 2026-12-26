import { expect, test } from '@playwright/test';
import { field } from '../../src/rooms/stubble/layout';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the Owl crossing plays from the fence to the scarecrow, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1&field=1&compare=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__game!.pause(true));
    const state = () => page.evaluate(() => window.__game!.field()!);
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const photograph = async (what: string) => {
      const frame = await page.evaluate(() => window.__game!.state().frame);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/owl-${what}-${name}.png` });
    };
    /** Plays on in small steps until something is so. */
    const until = (what: string) => page.evaluate((wanted) => {
      const game = window.__game!;
      for (let i = 0; i < 400; i++) {
        const { owl } = game.field()!;
        const over = Math.hypot(owl.x - game.field()!.maude.x, owl.z - game.field()!.maude.z) < 4.4;
        if (wanted === 'over' ? owl.near && over : wanted === 'clear' ? !owl.near : owl.near && (wanted === 'near' || owl.state === wanted)) return true;
        game.skip(0.05);
      }
      return false;
    }, what);

    await skip(1);
    expect((await state()).maude.holding).toBe('lantern');

    // She walks, the Owl sets off, and she stops with it almost above her.
    await page.keyboard.down('ArrowUp');
    expect(await until('near')).toBe(true);
    expect((await state()).words[0]).toBe('Good evening, little light.');
    await skip(0.6);
    await photograph('coming');
    expect((await state()).moon).toBeLessThan(0.6);
    expect(await until('over')).toBe(true);
    await page.keyboard.up('ArrowUp');
    await photograph('over');
    expect(await until('clear')).toBe(true);
    await skip(2);
    expect(await state()).toMatchObject({ caught: 0, owl: { visits: 1 } });
    expect((await state()).moon).toBeGreaterThan(0.9);

    // Behind the first bundle, and then on without ever stopping.
    const [first] = field.bundles;
    await page.evaluate(([x, z]) => window.__game!.standInField(x, z), [first.x + 1.1, first.z]);
    await skip(0.5);
    expect((await state()).hidden).toBe(true);
    await page.keyboard.down('ArrowUp');
    expect(await until('diving')).toBe(true);
    await skip(0.4);
    await photograph('diving');
    await skip(0.8);
    await photograph('beside');
    await page.keyboard.up('ArrowUp');
    await skip(2.5);
    await photograph('sorry');
    await skip(5);
    const woken = await state();
    expect(woken).toMatchObject({ caught: 1, hidden: true, maude: { holding: 'lantern' } });
    expect(woken.maude.z).toBeCloseTo(first.z, 1);
    await photograph('woken');

    // Without her lantern nobody comes, but she freezes, and wakes with it beside her.
    const { visits } = woken.owl;
    await page.evaluate((z) => window.__game!.standInField(0, z), first.z - 5);
    await page.keyboard.press('e');
    await skip(1);
    expect((await state()).maude.holding).toBeNull();
    // Off to one side, because the lantern stands in front of her.
    await page.keyboard.down('ArrowLeft');
    await skip(4);
    await page.keyboard.up('ArrowLeft');
    await skip(45);
    expect((await state()).owl.visits).toBe(visits);
    await skip(6);
    expect((await state()).frozen).toBe(1);
    await page.keyboard.press('e');
    await skip(1);
    expect((await state()).maude.holding).toBe('lantern');

    // To the scarecrow, and back for another go.
    await page.evaluate(([x, z]) => window.__game!.standInField(x, z), [field.goal.x + 1.4, field.goal.z + 1.2]);
    await skip(4);
    expect((await state()).across).toBe(true);
    await photograph('across');
    for (const look of ['The Gentleman', 'The Pale One', 'The Dinner Guest']) {
      await page.getByRole('button', { name: /^Look: / }).click();
      await expect(page.getByRole('button', { name: `Look: ${look}` })).toBeVisible();
      await skip(0.5);
      await photograph(look.replace(/ /g, '-').toLowerCase());
    }
    await page.getByRole('button', { name: 'Cross again' }).click();
    await skip(1);
    expect(await state()).toMatchObject({ across: false, caught: 0, maude: { holding: 'lantern', x: field.start.x, z: field.start.z } });
    await expect(page.getByText('Across!')).toBeHidden();
    expect(problems).toEqual([]);
  });
}
