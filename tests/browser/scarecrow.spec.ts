import { expect, test } from '@playwright/test';
import { campPlan, scarecrowAt, tinsPlan } from '../../src/rooms/stubble/ditchLayout';

// She has carried her lantern all the way here instead of leaving it at the ice.
for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the pie tins explain themselves, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1&field=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__game!.pause(true));
    const state = async () => (await page.evaluate(() => window.__game!.field()))!;
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const stand = async (x: number, z: number) => {
      await page.evaluate(([x, z]) => window.__game!.standInField(x, z), [scarecrowAt.x + x, scarecrowAt.z + z]);
      await skip(0.1);
    };
    const peck = async () => {
      await page.keyboard.press('e');
      await skip(1);
    };
    const photograph = async (what: string) => {
      const frame = await page.evaluate(() => {
        window.__game!.draw();
        return window.__game!.state().frame;
      });
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/scarecrow-${what}-${name}.png` });
    };
    const [low, right, high] = tinsPlan.tins;
    const { stub } = campPlan;

    // Put down where the light can't get into the ice.
    await stand(2.2, 3.1);
    await peck();
    expect((await state()).maude.holding).toBeNull();
    await skip(2);
    expect((await state()).words).toEqual(['Don’t mind me. I work nights.', 'I only stop when it gets light.']);
    await photograph('hours');
    await skip(3);

    // A dark tin, and the lantern that isn't hers.
    await stand(low.x - 0.8, low.z);
    await peck();
    expect(await state()).toMatchObject({ tins: { off: [1, 1, 3] }, words: ['Rattle away. A pie tin', 'is nothing without a light.'] });
    await skip(3);
    await stand(stub.x + 0.1, stub.z + 0.8);
    await peck();
    expect((await state()).wick[0]).toBe('That one’s frozen in.');
    expect((await state()).maude.holding).toBeNull();

    // Hers comes up again, and beside the end of the ice it does what it should.
    await stand(2.2, 3.1);
    await peck();
    expect((await state()).maude.holding).toBe('lantern');
    await stand(-1.1, 2);
    await peck();
    await skip(2);
    expect((await state()).light.stoppedBy).toBeNull();
    await photograph('light');

    // The tin she is at goes before the lantern beside it.
    await stand(low.x - 0.5, low.z + 0.6);
    await peck();
    expect(await state()).toMatchObject({ tins: { off: [0, 1, 3] }, maude: { holding: null } });
    await stand(right.x, right.z + 0.9);
    await peck();
    expect((await state()).tins.off).toEqual([0, 0, 3]);
    const { x, z } = tinsPlan.bucket;
    await stand(x, z + 0.75);
    await page.keyboard.press('Space');
    await skip(1);
    expect((await state()).on).toBe('bucket');
    expect(high.off).toBe(3);
    for (let i = 0; i < 3; i++) await peck();
    await skip(2);
    expect((await state()).asleep).toBe(true);
  });
}
