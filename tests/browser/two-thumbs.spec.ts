import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

test('one thumb walks while the other pecks, and the page never zooms', async ({ page }) => {
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [id: number, x: number, y: number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) });
  await page.evaluate(() => {
    // Safari starts zooming whenever two touches or a gesture get past the page.
    const log = ((window as unknown as { slipped: string[] }).slipped = []) as string[];
    for (const name of ['touchmove', 'gesturestart', 'gesturechange']) {
      window.addEventListener(name, (event) => {
        const several = !('touches' in event) || (event as TouchEvent).touches.length > 1;
        if (several && event.cancelable && !event.defaultPrevented) log.push(name);
      });
    }
  });

  const box = (await page.getByRole('button', { name: 'Peck' }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const start = await page.evaluate(() => window.__game!.state().maude);
  await touch('touchStart', [0, 250, 600]);
  await touch('touchMove', [0, 250, 640]);
  await touch('touchStart', [0, 250, 640], [1, x, y]);
  await page.waitForFunction(() => window.__game!.state().maude.pecking, undefined, { timeout: 20_000 });
  for (let i = 1; i <= 5; i++) await touch('touchMove', [0, 250 - i * 12, 640 + i * 6], [1, x + i * 5, y]);
  // Leaving a finger out of the list lifts it.
  await touch('touchMove', [0, 190, 670]);

  // The peck is over and the walking thumb never let go, so she walks on.
  await page.waitForFunction(
    (from) => {
      const { maude } = window.__game!.state();
      return !maude.pecking && Math.hypot(maude.x - from.x, maude.z - from.z) > 0.6;
    },
    start,
    { timeout: 40_000 },
  );
  await touch('touchEnd');

  const allowed = await page.evaluate(() => window.dispatchEvent(new Event('gesturestart', { cancelable: true })));
  expect(allowed).toBe(false);
  expect(await page.evaluate(() => (window as unknown as { slipped: string[] }).slipped)).toEqual([]);
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
});
