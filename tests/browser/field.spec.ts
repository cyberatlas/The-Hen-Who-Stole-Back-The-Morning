import { expect, test } from '@playwright/test';
import { ditchPlan, scarecrowAt, tinsPlan } from '../../src/rooms/stubble/ditchLayout';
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
  test(`the whole field can be played on foot, from the fence to the Owl's bedtime, ${name}`, async ({ page }) => {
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
      const frame = await page.evaluate(() => window.__game!.state().frame);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/field-${what}-${name}.png` });
    };

    // Past the Owl, from bundle to bundle, to the near end of the ice.
    await walk(...field.bundles.map(({ x, z }): Place => [x - Math.sign(x) * 1.1, z]), [ditchPlan.course[0].x, ditchPlan.course[0].z + 1.8], [ditchPlan.course[0].x, ditchPlan.course[0].z + 1.2]);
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
    await expect(page.getByText('Fast asleep.')).toBeVisible();
    await photograph('asleep');
    for (const look of ['The Gentleman', 'The Pale One', 'The Dinner Guest']) {
      await page.getByRole('button', { name: /^Look: / }).click();
      await expect(page.getByRole('button', { name: `Look: ${look}` })).toBeVisible();
    }

    // Another go is a new field.
    await page.getByRole('button', { name: 'Cross again' }).click();
    await skip(7);
    expect(await state()).toMatchObject({ asleep: false, caught: 0, tins: { off: [2, 1, 3] }, maude: { holding: 'lantern', x: 0, z: 0 } });
    await expect(page.getByText('Fast asleep.')).toBeHidden();
    await expect(page.getByRole('button', { name: /^Look: / })).toHaveCount(1);
    expect(problems).toEqual([]);
  });
}
