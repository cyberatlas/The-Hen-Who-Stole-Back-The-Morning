import { expect, test } from '@playwright/test';
import { campPlan, ditchPlan, scarecrowAt, tinsPlan } from '../../src/rooms/stubble/ditchLayout';
import { Course } from '../../src/rooms/stubble/ditchLight';
import { field } from '../../src/rooms/stubble/layout';

type Place = [x: number, z: number];
const course = new Course(ditchPlan.course);
const along = (far: number): Place => [course.at(far).x, course.at(far).z];
/** A place as seen from the scarecrow. */
const beside = (x: number, z: number): Place => [scarecrowAt.x + x, scarecrowAt.z + z];

test.slow();

// Nothing here puts Maude anywhere. She walks by thumb, and keeps still while the Owl is about.
for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the whole field can be played on foot, from the fence to the frozen creek, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1&field=1&compare=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => {
      window.__game!.pause(true);
      // Made-up fingers can't be captured.
      document.querySelector<HTMLElement>('#game')!.setPointerCapture = () => {};
    });
    const state = async () => (await page.evaluate(() => window.__game!.field()))!;
    const skip = (seconds: number) => page.evaluate((s) => window.__game!.skip(s), seconds);
    const walk = async (...places: Place[]) => {
      for (const to of places) {
        const near = await page.evaluate(([x, z]) => {
          const game = window.__game!;
          const canvas = document.querySelector('#game')!;
          const thumb = (type: string, cx: number, cy: number) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: cx, clientY: cy, bubbles: true }));
          let [down, warned, away] = [false, 0, Infinity];
          for (let time = 0; time < 60; time += 1 / 30) {
            const { maude, owl } = game.field()!;
            const [dx, dz] = [x - maude.x, z - maude.z];
            away = Math.hypot(dx, dz);
            if (away < 0.12) break;
            warned = owl.near ? warned + 1 / 30 : 0;
            if (warned > 0.8) {
              if (down) thumb('pointerup', 100, 300);
              down = false;
            } else {
              if (!down) thumb('pointerdown', 100, 300);
              down = true;
              const push = away < 0.5 ? 26 : 60;
              thumb('pointermove', 100 + (dx / away) * push, 300 + (dz / away) * push);
            }
            game.skip(1 / 30);
          }
          if (down) thumb('pointerup', 100, 300);
          return away;
        }, to);
        expect(near, `walks to ${to.map((n) => n.toFixed(1))}`).toBeLessThan(0.2);
      }
      await skip(0.3);
    };
    const peck = async () => {
      await page.keyboard.press('e');
      await skip(1);
    };
    /** Opens the painted egg beside her: her lantern bumps it, she puts that down, and takes it up again after. */
    const remember = async (whose: string) => {
      for (let i = 0; i < 3; i++) await peck();
      await skip(4);
      expect(await page.evaluate(() => window.__game!.state().mornings)).toMatchObject({ open: whose, ready: true });
      // Nothing else moves while she looks, the Owl least of all.
      const { owl, warmth } = await state();
      await skip(3);
      expect(await state()).toMatchObject({ owl, warmth });
      await photograph(`egg-${whose}`);
      await page.keyboard.press('e');
      await skip(0.4);
      expect(await page.evaluate(() => window.__game!.state().mornings.open)).toBeNull();
      await peck();
      expect((await state()).maude.holding).toBe('lantern');
    };
    /** Scratches for the trail with the lantern in her beak, and keeps still while the Owl is about. */
    const uncover = async (name: string) => {
      await page.evaluate((name) => {
        const game = window.__game!;
        const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyE', key: 'e', bubbles: true }));
        let [held, warned] = [false, 0];
        for (let time = 0; time < 60 && !game.field()!.trail.found.includes(name); time += 1 / 30) {
          warned = game.field()!.owl.near ? warned + 1 / 30 : 0;
          const wanted = warned < 0.5;
          if (wanted !== held) key(wanted ? 'keydown' : 'keyup');
          held = wanted;
          game.skip(1 / 30);
        }
        key('keyup');
      }, name);
      await skip(1.6);
      expect((await state()).trail.found).toContain(name);
    };
    const clear = async ([from, to]: [number, number]) => {
      for (let far = from + 0.2; far < to; far += 0.6) {
        await walk(along(far));
        await page.keyboard.down('e');
        await skip(2);
        await page.keyboard.up('e');
        await skip(0.6);
      }
      await skip(2);
    };
    const photograph = async (what: string) => {
      const frame = await page.evaluate(() => {
        window.__game!.draw();
        return window.__game!.state().frame;
      });
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/field-${what}-${name}.png` });
    };

    // Past the Owl, from bundle to bundle, to the near end of the ice.
    const [first, second, third, fourth] = field.bundles.map(({ x, z }): Place => [x - Math.sign(x) * 1.1, z]);
    const [near, bank, far] = field.buried;
    await walk(first, [near.x, near.z + 0.8]);
    await photograph('covered');
    const shown = (await state()).trail.prints;
    await uncover('first');
    expect((await state()).trail.prints).toBeGreaterThan(shown + 5);
    await photograph('uncovered');
    // Behind the corn, in the dark, lies something round.
    await walk(second, [1.5, -22.9], [2.7, -22.9]);
    await remember('owl');
    await walk([bank.x, bank.z + 1.3]);
    await photograph('bank');
    await uncover('bank');
    await photograph('through');
    await walk([bank.x, bank.z - 1.8], third, [far.x, far.z + 0.8]);
    await uncover('second');
    // The lamp left too far back: the ice stays dark, and pecking at it gets an answer.
    const { x: iceX, z: iceZ } = ditchPlan.course[0];
    await walk(fourth, [iceX, iceZ + 4.4]);
    await peck();
    expect((await state()).maude.holding).toBeNull();
    const left = (await state()).maude;
    await walk([iceX + 1, iceZ + 2], [iceX, iceZ - 0.4]);
    await peck();
    await skip(1.5);
    expect((await state()).light.stoppedBy).toBe('dark');
    expect((await state()).wick[0]).toBe('Dark in there, isn’t it?');
    await photograph('dark');
    await walk([iceX + 1, iceZ + 2], [left.x, left.z]);
    await peck();
    expect((await state()).maude.holding).toBe('lantern');
    await walk([ditchPlan.course[0].x, ditchPlan.course[0].z + 1.8], [ditchPlan.course[0].x, ditchPlan.course[0].z + 1.2]);
    expect(await state()).toMatchObject({ caught: 0, frozen: 0, light: { stoppedBy: 'dark' } });
    await skip(0.5);
    expect((await state()).wick[0]).toBe('The Owl comes for lights that move.');
    await photograph('ice');
    await peck();
    await skip(1);
    expect((await state()).light.stoppedBy).toBe('snow');

    // Three drifts and a plug of straw.
    const [one, two, three] = ditchPlan.drifts;
    await walk([ditchPlan.course[0].x + 1, ditchPlan.course[0].z + 0.4], along(1.2));
    await clear(one);
    await photograph('running');
    await clear(two);
    expect((await state()).light.stoppedBy).toBe('straw');
    await walk(along(ditchPlan.plug - 0.8));
    await peck();
    expect((await state()).maude.holding).toBe('straw');
    await clear(three);
    expect((await state()).light.stoppedBy).toBeNull();

    // Out of the light's way with the straw, and then the tins.
    const [low, right, high] = tinsPlan.tins;
    await walk(beside(-3, 1));
    await peck();
    expect((await state()).maude.holding).toBeNull();
    await walk(beside(low.x - 0.8, low.z));
    await skip(1.5);
    await photograph('tins');
    await peck();
    await peck();
    await walk(beside(-1, 1.6), beside(right.x, right.z + 0.9));
    await peck();
    expect((await state()).tins).toMatchObject({ off: [0, 0, 3], wrong: 2 });
    const { x, z } = tinsPlan.bucket;
    await walk(beside(x, z + 1.3), beside(x, z + 0.75));
    await page.keyboard.press('Space');
    await skip(1);
    expect((await state()).on).toBe('bucket');
    expect(high.y).toBeGreaterThan(1.2);
    await peck();
    await peck();
    expect((await state()).asleep).toBe(false);
    await photograph('almost');
    await peck();
    await skip(2);
    expect(await state()).toMatchObject({ asleep: true, words: ['Good gracious.', 'Is that the time?'], caught: 0, frozen: 0 });
    await photograph('bedtime');
    await skip(4.6);
    await photograph('dozing');
    await skip(5);
    expect((await state()).wick[0]).toBe('Is it asleep? It’s asleep.');
    await photograph('asleep');

    // The round dent: she fits.
    const { dent, stub } = campPlan;
    await walk(beside(dent.x + 0.2, dent.z + 1), beside(dent.x, dent.z + 0.6));
    await page.keyboard.press('Space');
    await skip(9);
    expect(await state()).toMatchObject({ on: 'dent', sitting: true, words: [], wick: [], frozen: 0 });
    expect(stub.melted).toBeGreaterThan(0.5);
    await photograph('dent');

    // Back along her own light for the lantern. Wick has come to say where it is.
    const back: Place[] = [14, 12, 10, 8, 6, 4, 2].map((far) => along(Math.min(far, course.long)));
    await walk(beside(-1.6, 2.6), ...back, [ditchPlan.course[0].x + 0.9, ditchPlan.course[0].z + 0.6]);
    const lamp = await state();
    expect(lamp).toMatchObject({ asleep: true, friend: false, caught: 0 });
    await walk([ditchPlan.course[0].x + 0.75, ditchPlan.course[0].z + 1.2]);
    await peck();
    expect((await state()).maude.holding).toBe('lantern');
    await walk(along(2), ...back.slice(0, 6).reverse(), beside(-1.6, 2.6));
    await skip(2.2);
    expect(await state()).toMatchObject({ friend: true, words: ['That was a lamp.', 'Best sleep since autumn.'] });
    await photograph('friend');
    await walk(beside(-1.4, 0.4), beside(-0.6, -1.4), [-3.5, -65.9]);
    await remember('scarecrow');
    await walk([0.6, -66], [-0.7, -70.5], [0.1, -74.2]);
    await skip(4);
    await photograph('creek');
    await skip(8);
    expect(await state()).toMatchObject({ done: true, caught: 0, frozen: 0 });
    await expect(page.getByText('End of Chapter 2')).toBeVisible();
    await photograph('end');

    if (name === 'portrait') {
      // Home, where they have heard all about it.
      await page.getByRole('button', { name: 'Home to the coop' }).click();
      await skip(7);
      expect(await page.evaluate(() => window.__game!.field())).toBeNull();
      const home = await page.evaluate(() => window.__game!.state());
      expect(home).toMatchObject({ room: 'coop', aunties: { speaker: 'dot' } });
      expect(problems).toEqual([]);
      return;
    }

    // Another go is a new field.
    await page.getByRole('button', { name: 'Cross again' }).click();
    await skip(7);
    expect(await state()).toMatchObject({ asleep: false, caught: 0, tins: { off: [2, 1, 3] }, maude: { holding: 'lantern', x: 0, z: 0 } });
    await expect(page.getByText('End of Chapter 2')).toBeHidden();
    await expect(page.getByRole('button', { name: /^Owl: / })).toHaveCount(1);
    expect(problems).toEqual([]);
  });
}
