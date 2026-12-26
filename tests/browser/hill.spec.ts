import { expect, test } from '@playwright/test';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the rough Hill plays from the slope to the morning, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/hill.html?test=1');
    await page.waitForFunction(() => (window.__hill?.state().frame ?? 0) > 3, undefined, { timeout: 90_000 });
    await page.evaluate(() => window.__hill!.pause(true));
    const state = () => page.evaluate(() => window.__hill!.state());
    const skip = (seconds: number) => page.evaluate((s) => window.__hill!.skip(s), seconds);
    const photograph = async (what: string) => {
      await page.evaluate(() => window.__hill!.draw());
      await page.screenshot({ path: `screenshots/hill-${what}-${name}.png` });
    };
    const hold = async (key: string, seconds: number) => {
      await page.keyboard.down(key);
      await skip(seconds);
      await page.keyboard.up(key);
    };
    /** Keeps still until this much of it counts. */
    const until = async (held: number) => {
      for (let now = await state(); now.held < held && now.morning === null; now = await state()) await skip(Math.max(0.1, held - now.held));
    };

    // Up the hill with the lantern. There it is put down, and put out.
    await page.keyboard.press('e');
    await skip(1);
    expect((await state()).maude.holding).toBe('lantern');
    await hold('ArrowUp', 3);
    await skip(0.5);
    expect((await state()).slip).toContain('put the lantern down');
    await page.keyboard.press('e');
    await skip(1);
    expect(await state()).toMatchObject({ lampOut: false, maude: { holding: null } });
    await page.keyboard.press('e');
    await skip(4);
    expect(await state()).toMatchObject({ lampOut: true, maude: { holding: null } });

    // Onto the egg.
    await hold('ArrowUp', 0.5);
    await page.keyboard.press('Space');
    await skip(3);
    expect((await state()).maude.sitting).toBe(true);
    await photograph('sits');
    await until(29);
    await photograph('friends');
    expect(await state()).toMatchObject({ here: 2, fidgets: 0 });

    // One nudge only ruffles her. Pushing on gets her down, and nobody goes home for it.
    const before = await state();
    await hold('ArrowLeft', 0.2);
    expect(await state()).toMatchObject({ fidgets: 1, here: 2, maude: { sitting: true } });
    expect((await state()).glow).toBeLessThan(before.glow);
    await hold('ArrowDown', 3.5);
    expect(await state()).toMatchObject({ here: 2, maude: { sitting: false } });
    await hold('ArrowUp', 1.5);
    await page.keyboard.press('Space');
    await skip(3);
    expect((await state()).maude.sitting).toBe(true);

    await until(76);
    expect((await state()).dark).toBe(5);
    await until(93.5);
    await photograph('room-for-one-more');
    await until(99.5);
    await skip(1.2);
    expect((await state()).morning).not.toBeNull();
    // Nothing she does can spoil it now.
    await hold('ArrowDown', 5.5);
    await photograph('dawn');
    expect((await state()).maude.sitting).toBe(true);
    await skip(12.5);
    expect((await state()).day).toBe(1);
    await expect(page.getByText('Morning', { exact: true })).toBeVisible();
    await photograph('morning');

    // Again, the other way: with the space bar held.
    await page.getByRole('button', { name: 'Sit again' }).click();
    await skip(1);
    expect(await state()).toMatchObject({ held: 0, here: 0, day: 0, morning: null, lampOut: false });
    await page.getByRole('button', { name: /Keeping still/ }).click();
    await page.keyboard.press('e');
    await skip(1);
    await hold('ArrowUp', 3.4);
    await page.keyboard.press('e');
    await skip(1);
    await page.keyboard.press('e');
    await skip(4);
    await hold('ArrowUp', 0.6);
    await page.keyboard.press('Space');
    await skip(6);
    expect(await state()).toMatchObject({ way: 'resting', held: 0, slip: 'Hold the space bar', maude: { sitting: true } });
    await hold('Space', 6);
    const { held } = await state();
    expect(held).toBeGreaterThan(4);
    await skip(3);
    expect(await state()).toMatchObject({ held, fidgets: 0, maude: { sitting: true } });
    expect(problems).toEqual([]);
  });
}
