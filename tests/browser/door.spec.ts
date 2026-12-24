import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true });
test.setTimeout(240_000);

interface Finger {
  id: number;
  x: number;
  y: number;
}

const state = (page: Page) => page.evaluate(() => window.__game!.state());

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone-sideways', 844, 390],
] as const) {
  test(`with two thumbs: clonk, lantern down, door open, out onto the step, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/?test=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });

    const cdp = await page.context().newCDPSession(page);
    const thumb = { id: 0, x: width * 0.22, y: height * 0.6 };
    let walking: Finger | null = null;
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const walk = async (x: number, y: number) => {
      if (!walking) await touch('touchStart', [thumb]);
      const length = Math.hypot(x, y);
      walking = { ...thumb, x: thumb.x + (x / length) * 60, y: thumb.y - (y / length) * 60 };
      await touch('touchMove', [walking]);
    };
    const stop = async () => {
      walking = null;
      await touch('touchEnd', []);
    };
    const until = async (check: string) => {
      const wanted = `(() => { const { maude, door } = window.__game.state(); return ${check}; })()`;
      await page.waitForFunction(wanted, undefined, { timeout: 40_000 }).catch(async () => {
        const { maude, door } = await state(page);
        throw new Error(`Never came true: ${check}. ${JSON.stringify({ maude, door })}`);
      });
    };
    const peck = async () => {
      const box = (await page.getByRole('button', { name: 'Peck' }).boundingBox())!;
      const finger = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const others = walking ? [walking] : [];
      await touch('touchStart', [...others, finger]);
      await touch(walking ? 'touchMove' : 'touchEnd', others);
    };

    // Coarse pictures while she walks, or a slow test machine takes minutes. Sharp ones to look at.
    // The odd pixel makes the page notice.
    const draw = (how: 'coarse' | 'sharp') =>
      cdp.send('Emulation.setDeviceMetricsOverride', { width, height: how === 'sharp' ? height : height - 1, deviceScaleFactor: how === 'sharp' ? 1 : 0.3, mobile: true });
    const photograph = async (what: string) => {
      await draw('sharp');
      const { frame } = await state(page);
      await page.waitForFunction((from) => window.__game!.state().frame > from + 1, frame, { timeout: 40_000 });
      await page.screenshot({ path: `screenshots/door-${what}-${name}.png` });
      await draw('coarse');
    };
    await draw('coarse');

    // To the lantern, and peck without letting go of the walk.
    await walk(1, -0.05);
    await until('maude.x > 2.5');
    await walk(0.55, 1);
    await until(`maude.inReach === 'lantern'`);
    await peck();
    await until(`maude.holding === 'lantern' && !maude.pecking`);
    // Along the wall to the door.
    await walk(-1, 0.55);
    await until('maude.x < 2.3');
    await stop();

    await peck();
    await until('maude.balking');
    await expect(page.locator('.noise:visible')).toHaveText('clonk');
    await photograph('clonk');
    expect((await state(page)).maude.holding).toBe('lantern');
    expect((await state(page)).door.angle).toBe(0);
    await until('!maude.balking');

    await peck();
    await until('maude.holding === null && !maude.pecking');
    expect((await state(page)).lantern.intensity).toBeGreaterThan(0);
    await peck();
    await until('door.open && door.outlook === 1');
    await photograph('farm');

    // Take the light along, and go out.
    await peck();
    await until(`maude.holding === 'lantern' && !maude.pecking`);
    const { maude } = await state(page);
    await walk(Math.sign(1.82 - maude.x) || 1, 0);
    await until('Math.abs(maude.x - 1.82) < 0.15');
    await walk(0, 1);
    await until('maude.z < -5.4');
    await stop();
    await until('door.outlook === 1');
    await photograph('step');
    // The music has come outside with her.
    await page.waitForFunction(() => window.__game!.state().music.place === 'yard', undefined, { timeout: 40_000 });

    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
    // And back into the warm.
    await walk(0, -1);
    await until('maude.z > -3 && door.outlook === 0');
    await stop();
    expect(problems).toEqual([]);
  });
}
