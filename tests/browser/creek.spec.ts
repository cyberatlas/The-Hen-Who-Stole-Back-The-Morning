import { expect, test } from '@playwright/test';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the rough creek plays from bank to bank, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    await page.goto('/creek.html?test=1');
    await page.waitForFunction(() => (window.__creek?.state().frame ?? 0) > 3, undefined, { timeout: 90_000 });
    await page.evaluate(() => window.__creek!.pause(true));
    const state = () => page.evaluate(() => window.__creek!.state());
    const skip = (seconds: number) => page.evaluate((s) => window.__creek!.skip(s), seconds);
    const photograph = async (what: string) => {
      await page.evaluate(() => window.__creek!.draw());
      await page.screenshot({ path: `screenshots/creek-${what}-${name}.png` });
    };
    const press = async (key: string, seconds: number) => {
      await page.keyboard.press(key);
      await skip(seconds);
    };
    /** Walks her there with the keys, first along one side and then the other. */
    const walk = async (x: number, z: number) => {
      for (const [axis, to, less, more] of [['x', x, 'ArrowLeft', 'ArrowRight'], ['z', z, 'ArrowUp', 'ArrowDown']] as const) {
        const key = (await state()).maude[axis] > to ? less : more;
        const sign = key === less ? -1 : 1;
        await page.keyboard.down(key);
        for (let i = 0; i < 80 && (to - (await state()).maude[axis]) * sign > 0.04; i++) await skip(0.05);
        await page.keyboard.up(key);
      }
      await skip(0.3);
    };
    const hopOnto = async (what: string, ...keys: string[]) => {
      for (const key of keys) await page.keyboard.down(key);
      await skip(0.02);
      await page.keyboard.press('Space');
      await skip(0.1);
      for (const key of keys) await page.keyboard.up(key);
      await skip(0.8);
      expect((await state()).maude.on).toBe(what);
    };
    /** Held upright, with the button on the screen. */
    const hop = (down: boolean) => {
      if (name === 'landscape') return down ? page.keyboard.down('Space') : page.keyboard.up('Space');
      return page.locator('.round.hop').dispatchEvent(down ? 'pointerdown' : 'pointerup', { pointerId: 7, bubbles: true });
    };
    const flutter = async (photo: string) => {
      await hop(true);
      await skip(0.8);
      expect((await state()).maude.fluttering).toBe(true);
      await photograph(photo);
      await skip(4);
      await hop(false);
      await skip(0.5);
    };
    const send = async (photo: string) => {
      await press('e', 0.6);
      expect((await state()).lantern.sliding).toBe(true);
      await photograph(photo);
      await skip(3.5);
      expect(await state()).toMatchObject({ lantern: { sliding: false }, maude: { holding: null } });
    };

    // Up the willow in the dark: she thinks better of it.
    await walk(-2.7, 0.55);
    await hopOnto('willow knee', 'ArrowUp');
    await hopOnto('willow bough', 'ArrowUp');
    await hopOnto('willow fork', 'ArrowUp', 'ArrowRight');
    await press('Space', 0.6);
    expect(await state()).toMatchObject({ maude: { on: 'willow fork' }, slip: expect.stringContaining('dark') });
    await photograph('dark');

    // Down again, and the light goes first.
    await page.evaluate(() => window.__creek!.stand(0.5, 0.6));
    await walk(0.6, 0.3);
    await press('e', 0.8);
    expect((await state()).maude.holding).toBe('lantern');
    // Past the island it lights nothing she could reach. It is lost property, until she pecks at the Colonel.
    await walk(4, -1.5);
    await press('e', 9);
    expect((await state()).slip).toContain('lost property');
    await walk(2.7, -1.8);
    await press('e', 1);
    expect(await state()).toMatchObject({ words: ['Lost property. One lamp.', 'Sign here. And here.'], maude: { holding: null } });
    await press('e', 0.8);
    expect((await state()).maude.holding).toBe('lantern');

    await walk(0.4, -0.8);
    await walk(0.4, -1.5);
    await photograph('bank');
    await send('sent');
    await walk(0.4, 0.55);
    await walk(-2.7, 0.55);
    await hopOnto('willow knee', 'ArrowUp');
    await hopOnto('willow bough', 'ArrowUp');
    await hopOnto('willow fork', 'ArrowUp', 'ArrowRight');
    await skip(1);
    await photograph('aims');

    // A tap is not enough. The Colonel brings her back, and the light stays where it is.
    await press('Space', 7);
    expect(await state()).toMatchObject({ caught: 1, land: 'bank', maude: { holding: null } });
    await walk(-2.7, 0.55);
    await hopOnto('willow knee', 'ArrowUp');
    await hopOnto('willow bough', 'ArrowUp');
    await hopOnto('willow fork', 'ArrowUp', 'ArrowRight');
    await flutter('flutters');
    expect((await state()).land).toBe('lodge');
    await skip(1);
    await photograph('lodge');

    // Off the boat, round the reeds.
    const { lantern, maude } = await state();
    if (maude.x > 0.3) {
      await walk(1.83, maude.z);
      await walk(1.83, -6.75);
    } else await walk(-0.8, maude.z);
    await walk(lantern.x, -6.75);
    await press('e', 0.8);
    expect((await state()).maude.holding).toBe('lantern');
    await walk(-0.6, -7.5);
    await walk(-0.6, -8.15);
    await photograph('lodge-edge');
    await send('off-the-boat');
    expect((await state()).lantern.x).toBeLessThan(-1);
    await walk(-0.6, -7);
    await walk(0.95, -6.75);
    await hopOnto('lodge sticks', 'ArrowUp');
    await hopOnto('lodge top', 'ArrowUp', 'ArrowLeft');
    await skip(1);
    await photograph('to-the-ducks');
    await flutter('over-the-reeds');
    expect((await state()).land).toBe('duck house');
    await skip(1);
    await photograph('duck-house');

    // Sent off to the side it is no use to her, so the Colonel brings it back.
    await walk(-2.4, -13.7);
    await press('e', 0.8);
    expect((await state()).maude.holding).toBe('lantern');
    await walk(-2.1, -14);
    await page.keyboard.down('ArrowRight');
    await skip(1);
    await page.keyboard.up('ArrowRight');
    await press('e', 6);
    expect((await state()).lantern.x).toBeLessThan(-1.2);
    await press('e', 0.8);
    expect((await state()).maude.holding).toBe('lantern');

    // Over the old lantern to the far bank.
    await walk(-1.85, -15);
    await send('over-the-old-one');
    await walk(-1.7, -13.4);
    await walk(-3.4, -13.4);
    await hopOnto('duck house step', 'ArrowUp');
    await hopOnto('duck house roof', 'ArrowUp');
    await skip(1);
    await photograph('looks-down');
    await flutter('over');
    expect((await state()).land).toBe('far bank');
    await skip(6);
    await photograph('far-bank');
    expect((await state()).done).toBe(true);
    await expect(page.getByText('The Colonel carried her back once.')).toBeVisible();
    await page.getByRole('button', { name: 'Cross again' }).click();
    await skip(0.5);
    expect(await state()).toMatchObject({ land: 'bank', done: false, lantern: { sliding: false } });
    expect(problems).toEqual([]);
  });
}
