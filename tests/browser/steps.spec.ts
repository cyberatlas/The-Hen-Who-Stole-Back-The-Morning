import { expect, test } from '@playwright/test';

const DOOR = { x: 1.818, z: -4.09 };

test('her feet sound like what she walks on, and print the snow as they land', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?test=1&compare=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });

  // The tap also wakes the sound. The tag goes round the styles still in the running.
  const tag = page.getByRole('button', { name: 'Steps:' });
  await expect(tag).toHaveText('Steps: Cork and felt');
  await tag.click();
  await expect(tag).toHaveText('Steps: The little band');
  await page.waitForTimeout(500);

  const walk = (x: number, z: number, seconds: number) => page.evaluate(([sx, sz, time]) => {
    const game = window.__game!;
    game.stand(sx, sz, Math.PI);
    const before = game.state();
    game.skip(time);
    const after = game.state();
    return { steps: after.steps.heard - before.steps.heard, last: after.steps.last, prints: after.footprints - before.footprints };
  }, [x, z, seconds]);

  await page.keyboard.down('ArrowUp');
  const inside = await walk(2.5, 2.5, 0.8);
  expect(inside.last).toBe('boards');
  expect(inside.steps).toBeGreaterThan(1);
  expect(inside.prints).toBe(0);
  const outside = await walk(DOOR.x, DOOR.z - 5, 2);
  await page.keyboard.up('ArrowUp');
  expect(outside.last).toBe('snow');
  expect(outside.prints).toBeGreaterThan(5);
  // One moment for both, so there are exactly as many.
  expect(outside.steps).toBe(outside.prints);

  const { frame } = await page.evaluate(() => window.__game!.state());
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
  await page.screenshot({ path: 'screenshots/steps-in-snow.png' });
  await page.evaluate(() => window.__game!.stand(0.3, 1.2, 1.2));
  const { frame: next } = await page.evaluate(() => window.__game!.state());
  await page.waitForFunction((from) => window.__game!.state().frame > from + 1, next, { timeout: 40_000 });
  await page.screenshot({ path: 'screenshots/steps-by-the-nest.png' });
  expect(problems).toEqual([]);
});
