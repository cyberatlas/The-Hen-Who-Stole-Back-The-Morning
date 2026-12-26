import { expect, test } from '@playwright/test';
import { ditchPlan, tinsPlan } from '../../src/rooms/stubble/ditchLayout';
import { Course } from '../../src/rooms/stubble/ditchLight';

const course = new Course(ditchPlan.course);
const end = ditchPlan.course.at(-1)!;
/** A place as seen from the scarecrow. */
const beside = (x: number, z: number) => ({ x: end.x - tinsPlan.from.x + x, z: end.z - tinsPlan.from.z + z });

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`light runs down the ice and through the pie tins, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/ice.html?test=1');
    await page.waitForFunction(() => (window.__ice?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.evaluate(() => window.__ice!.pause(true));
    const state = () => page.evaluate(() => window.__ice!.state());
    const skip = (seconds: number) => page.evaluate((s) => window.__ice!.skip(s), seconds);
    const stand = ({ x, z }: { x: number; z: number }, heading = Math.PI) => page.evaluate(([a, b, c]) => window.__ice!.stand(a, b, c), [x, z, heading]);
    const photograph = async (what: string) => {
      const { frame } = await state();
      await page.waitForFunction((from) => window.__ice!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/ice-${what}-${name}.png` });
    };
    const peck = async () => {
      await page.keyboard.press('e');
      await skip(1);
    };
    const scratch = async (seconds: number) => {
      await page.keyboard.down('e');
      await skip(seconds);
      await page.keyboard.up('e');
      await skip(0.6);
    };
    const clear = async ([from, to]: [number, number]) => {
      for (let along = from + 0.2; along < to; along += 0.6) {
        await stand(course.at(along));
        await scratch(2);
      }
      await skip(2);
    };

    // The lantern goes down by the ice, and its light stops at the snow.
    await skip(0.5);
    await peck();
    expect((await state()).maude.holding).toBe('lantern');
    await stand({ x: ditchPlan.course[0].x, z: ditchPlan.course[0].z + 1.2 });
    await skip(0.3);
    expect((await state()).light.stoppedBy).toBe('dark');
    await peck();
    await skip(1);
    expect((await state()).light.stoppedBy).toBe('snow');
    await photograph('first');
    // Left alone, she gets one hint about the snow, and a slip about scratching.
    await stand(course.at(ditchPlan.drifts[0][0] - 0.2));
    await skip(6);
    await expect(page.getByText('Hold E to scratch')).toBeVisible();
    for (let i = 0; i < 40 && (await state()).wick[0] !== 'It stops where the snow starts.'; i++) await skip(0.5);
    expect((await state()).wick[0]).toBe('It stops where the snow starts.');

    // Scratched clear, the first drift and the second let it run as far as the straw.
    await clear(ditchPlan.drifts[0]);
    await expect(page.getByText('Hold E to scratch')).toBeHidden();
    expect((await state()).light.to).toBeGreaterThan(ditchPlan.drifts[0][1]);
    await photograph('through');
    await clear(ditchPlan.drifts[1]);
    expect((await state()).light.stoppedBy).toBe('straw');
    await stand(course.at(ditchPlan.plug - 0.8));
    await photograph('straw');
    await peck();
    expect((await state()).maude.holding).toBe('straw');
    await skip(1);
    expect((await state()).light.stoppedBy).toBe('snow');
    // She can scratch with a full beak.
    await clear(ditchPlan.drifts[2]);
    expect(await state()).toMatchObject({ maude: { holding: 'straw' }, light: { stoppedBy: null }, tins: { off: [2, 1, 3], wrong: 0 } });
    await stand(beside(-3.2, 1), -Math.PI / 2);
    await peck();
    expect((await state()).maude.holding).toBeNull();

    // Two tins from the ground. The third hangs too high, until she hops on the bucket.
    const [low, right, high] = tinsPlan.tins;
    await stand(beside(low.x - 0.8, low.z), Math.PI / 2);
    await skip(1.5);
    await photograph('tins');
    await skip(20);
    expect((await state()).tins.stirred).toBe(1);
    await peck();
    await peck();
    await stand(beside(right.x, right.z + 0.8));
    await peck();
    expect((await state()).tins).toMatchObject({ off: [0, 0, 3], wrong: 2 });
    await stand(beside(high.x + 0.3, high.z + 0.8));
    await peck();
    expect((await state()).tins.off[2]).toBe(3);
    await stand(beside(tinsPlan.bucket.x, tinsPlan.bucket.z + 0.75));
    await page.keyboard.press('Space');
    await skip(1);
    expect((await state()).maude.on).toBe('bucket');
    await peck();
    await photograph('bucket');
    await peck();
    expect((await state()).tins.arrived).toBe(false);
    await peck();
    await skip(1);
    expect((await state()).tins.arrived).toBe(true);
    await photograph('arrived');
    await skip(4);
    await expect(page.getByText('Fast asleep.')).toBeVisible();
    await photograph('asleep');
    expect(problems).toEqual([]);
  });
}

test('a lantern carried across the middle is brought back', async ({ page }) => {
  await page.goto('/ice.html?test=1');
  await page.waitForFunction(() => (window.__ice?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__ice!.pause(true));
  const state = () => page.evaluate(() => window.__ice!.state());
  const skip = (seconds: number) => page.evaluate((s) => window.__ice!.skip(s), seconds);
  await page.keyboard.press('e');
  await skip(1);
  await page.evaluate(() => window.__ice!.stand(3, -5.5));
  await page.keyboard.down('ArrowUp');
  await skip(1.2);
  await expect(page.getByText('How thoughtful.')).toBeVisible();
  await skip(1.8);
  await page.keyboard.up('ArrowUp');
  expect((await state()).caught).toBe(1);
  await skip(5);
  const { maude } = await state();
  expect(maude.z).toBeCloseTo(0, 1);
  expect(maude.holding).toBe('lantern');
});
