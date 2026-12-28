import { expect, test } from '@playwright/test';
import { farm } from '../../src/rooms/yard/layout';
import { field } from '../../src/rooms/stubble/layout';

const DOOR = { x: 1.818, z: -4.09 };
/** Where she ends up in front of the lamp, in the yard's measurements. */
const { at, turn } = farm.house;
const LAMP = [at[0] + 0.1 * Math.cos(turn) + 1.5 * Math.sin(turn), at[1] - 0.1 * Math.sin(turn) + 1.5 * Math.cos(turn)];

test.slow();

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844]] as const) {
  test(`Maude goes under the yard gate, crosses the field by thumb and comes home, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__game!.pause(true));
    const farmState = () => page.evaluate(() => window.__game!.state());
    const fieldState = () => page.evaluate(() => window.__game!.field());
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const stand = async (x: number, z: number, heading: number) => {
      await page.evaluate(([sx, sz, way]) => window.__game!.stand(sx, sz, way), [DOOR.x + x, DOOR.z + z, heading]);
      await skip(1);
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
      await page.screenshot({ path: `screenshots/gate-${what}-${name}.png` });
    };

    // The lamp is lit the short way: lantern, hood, oil, lamp, lantern, lamp.
    await page.evaluate(() => window.__game!.stand(3, -3.1, 3.1));
    await peck();
    // Before that, the gate is only a gate.
    await stand(0, -19.5, Math.PI);
    await peck();
    expect((await farmState()).maude.holding).toBeNull();
    await skip(6);
    expect(await fieldState()).toBeNull();
    await peck();
    await stand(2.3, -14.2, 1.9);
    await peck();
    await skip(18);
    await peck();
    await stand(-7.9, -12.2, 1.2);
    await peck();
    await peck();
    expect((await farmState()).maude.holding).toBe('oil jar');
    await stand(LAMP[0], LAMP[1], 2.6);
    await peck();
    await stand(-7.9, -12.2, 1.2);
    await peck();
    await stand(LAMP[0], LAMP[1], 2.6);
    await peck();
    expect((await farmState()).yard.lamp).toBe('lit');
    await skip(8);

    // Without her lantern she stays here, and the slip says why.
    await stand(-1, -19.2, Math.PI);
    await expect(page.getByText('It’s only snow under the gate.')).toHaveCount(1);
    await stand(0.6, -17.4, 0);
    await peck();
    expect((await farmState()).maude.holding).toBeNull();
    await stand(0, -19.5, Math.PI);
    await skip(2);
    await expect(page.getByText('She’ll want her lantern.')).toBeVisible();
    await peck();
    await skip(6);
    expect(await fieldState()).toBeNull();
    await stand(0.6, -17.6, 0);
    await peck();
    expect((await farmState()).maude.holding).toBe('lantern');

    // With it, she digs. Pushing and pecking in the dark does nothing.
    await stand(0, -19.5, Math.PI);
    await skip(2);
    await expect(page.getByText('It’s only snow under the gate.')).toBeVisible();
    await photograph('slip');
    await page.keyboard.down('e');
    await skip(2.5);
    await photograph('digging');
    for (let i = 0; i < 60 && await page.locator('.passage .iris').first().isHidden(); i++) await skip(0.1);
    await page.keyboard.up('e');
    await skip(1);
    await page.keyboard.down('ArrowUp');
    await skip(1.5);
    await page.keyboard.press('e');
    await photograph('under');
    await skip(1.5);
    await page.keyboard.up('ArrowUp');
    expect(await fieldState()).toMatchObject({ maude: { x: field.start.x, z: field.start.z, holding: 'lantern' } });
    await skip(3);
    await photograph('field');
    await expect(page.getByText('End of Chapter 1')).toBeHidden();
    expect((await farmState()).music.place).toBe('stubble');

    // The iPad is turned while she walks, and turned back.
    await page.keyboard.down('ArrowUp');
    await skip(1);
    await page.setViewportSize({ width: height, height: width });
    await page.waitForTimeout(300);
    await skip(0.5);
    const { onScreen } = (await fieldState())!;
    expect(Math.max(Math.abs(onScreen.x), Math.abs(onScreen.y))).toBeLessThan(0.9);
    await photograph('turned');
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    // Another app comes in front: she stops, although the key was never let go.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await skip(0.6);
    const before = (await fieldState())!.maude.z;
    await skip(1);
    expect((await fieldState())!.maude.z).toBeCloseTo(before, 2);
    await page.keyboard.up('ArrowUp');

    // Across by thumb, from bundle to bundle, keeping still whenever the Owl is near.
    // Halfway a bank of snow has to be dug through.
    const bank = field.buried.find(({ name }) => name === 'bank')!;
    const bundles = field.bundles.map(({ x, z }) => [x - Math.sign(x) * 1.1, z]);
    const way = [...bundles.slice(0, 2), [bank.x, bank.z + 1], [bank.x, bank.z - 1.6], ...bundles.slice(2), [field.ice.x, field.ice.z]];
    const crossed = await page.evaluate(([places]) => {
      const game = window.__game!;
      const canvas = document.querySelector('#game')!;
      const thumb = (type: string, x: number, y: number) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
      // Made-up fingers can't be captured.
      canvas.setPointerCapture = () => {};
      const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE', bubbles: true }));
      let [next, down, warned, time, digs] = [0, false, 0, 0, false];
      for (; time < 150 && Math.hypot(places.at(-1)![0] - game.field()!.maude.x, places.at(-1)![1] - game.field()!.maude.z) > 0.5; time += 1 / 15) {
        const { maude, owl } = game.field()!;
        warned = owl.near ? warned + 1 / 15 : 0;
        const [dx, dz] = [places[next][0] - maude.x, places[next][1] - maude.z];
        const far = Math.hypot(dx, dz);
        if (far < 0.5 && next < places.length - 1) next += 1;
        const dig = next === 3 && warned < 0.6 && !game.field()!.trail.found.includes('bank');
        if (dig !== digs) key(dig ? 'keydown' : 'keyup');
        digs = dig;
        // A second to notice.
        if (warned > 0.8 || dig) {
          if (down) thumb('pointerup', 100, 300);
          down = false;
        } else {
          if (!down) thumb('pointerdown', 100, 300);
          down = true;
          thumb('pointermove', 100 + (dx / far) * 60, 300 + (dz / far) * 60);
        }
        game.skip(1 / 15);
      }
      if (down) thumb('pointerup', 100, 300);
      return { time, ...game.field()! };
    }, [way]);
    expect(crossed).toMatchObject({ caught: 0, frozen: 0, maude: { holding: 'lantern' } });
    expect(crossed.time).toBeLessThan(120);
    await photograph('ice');

    // Home by the fence, to where she left, with everything as it was.
    await page.evaluate(() => window.__game!.standInField(0, 1.2));
    await peck();
    await skip(6);
    expect(await fieldState()).toBeNull();
    const home = await farmState();
    expect(home).toMatchObject({ room: 'yard', maude: { holding: 'lantern' }, yard: { lamp: 'lit' }, rescues: 0 });
    expect(Math.hypot(home.maude.x - DOOR.x, home.maude.z - DOOR.z + 19.5)).toBeLessThan(0.8);
    expect(Math.max(Math.abs(home.maudeOnScreen.x), Math.abs(home.maudeOnScreen.y))).toBeLessThan(0.9);
    expect(home.music.place).toBe('porch');
    await photograph('home');

    // And under once more: a fresh start, and back by a peck at the fence behind her.
    await peck();
    await skip(6);
    expect(await fieldState()).toMatchObject({ asleep: false, maude: { z: field.start.z, holding: 'lantern' } });
    await page.keyboard.down('ArrowDown');
    await skip(1);
    await page.keyboard.up('ArrowDown');
    await peck();
    await skip(6);
    expect(await fieldState()).toBeNull();
    expect((await farmState()).maude.holding).toBe('lantern');
    expect(problems).toEqual([]);
  });
}
