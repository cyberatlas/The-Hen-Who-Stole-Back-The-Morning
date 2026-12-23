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

test('a zoom that gets through anyway is undone, and she still walks', async ({ page }) => {
  // Chrome obeys the page's no-zoom setting. Safari does not, so take the setting out.
  await page.route('**/?test=1', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('maximum-scale=1, user-scalable=no', 'maximum-scale=5, minimum-scale=1') });
  });
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  const cdp = await page.context().newCDPSession(page);
  const seen = async () => {
    // Where the button is on the glass, not on the page.
    const { left, top, width } = await page.locator('.peck').evaluate((element) => {
      const view = window.visualViewport!;
      const box = element.getBoundingClientRect();
      return { left: (box.left - view.offsetLeft) * view.scale, top: (box.top - view.offsetTop) * view.scale, width: box.width * view.scale };
    });
    return [left, top, width].map((value) => Math.round(value / 3));
  };
  const before = await seen();
  await page.addStyleTag({ content: '* { touch-action: auto !important }' });
  await cdp.send('Input.synthesizePinchGesture', { x: 600, y: 400, scaleFactor: 1.7, gestureSourceType: 'mouse' });
  await page.waitForFunction(() => window.visualViewport!.scale > 1.5, undefined, { timeout: 10_000 });
  await expect.poll(seen).toEqual(before);
  await page.screenshot({ path: 'screenshots/zoom-undone.png' });

  const start = await page.evaluate(() => window.__game!.state().maude);
  // Chrome counts touches in page units, which the zoom has made bigger.
  const { scale } = await page.evaluate(() => ({ scale: window.visualViewport!.scale }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: 250 / scale, y: 600 / scale }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 0, x: 250 / scale, y: 670 / scale }] });
  await expect(page.locator('.stick')).toBeVisible();
  // The stick shows up under the thumb, not where the zoomed page thinks it is.
  expect(await page.locator('.stick').evaluate((element) => element.style.left)).toMatch(/^2(49|50)/);
  await page.waitForFunction((from) => window.__game!.state().maude.z > from.z + 0.5, start, { timeout: 30_000 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});
