import { expect, test } from '@playwright/test';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180]] as const) {
  test(`the grain scoop goes from the top of the slope into the heap, and again, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/sled.html?test=1');
    await page.waitForFunction(() => (window.__sled?.state().frame ?? 0) > 3, undefined, { timeout: 90_000 });
    await page.evaluate(() => window.__sled!.pause(true));
    const state = () => page.evaluate(() => window.__sled!.state());
    const skip = (seconds: number) => page.evaluate((s) => window.__sled!.skip(s), seconds);
    const photograph = async (what: string) => {
      await page.evaluate(() => window.__sled!.draw());
      await page.screenshot({ path: `screenshots/sled-${what}-${name}.png` });
    };
    const drive = (byItself: boolean) => page.evaluate((on) => window.__sled!.steer(on), byItself);

    // She waits for the player, however long that takes.
    await skip(3);
    expect(await state()).toMatchObject({ going: false, slip: 'Space to set off' });
    await photograph('top');
    await page.keyboard.press('Space');
    await skip(1);
    expect(await state()).toMatchObject({ going: true, slip: 'Left and right to steer' });

    // The keys steer.
    await page.keyboard.down('ArrowRight');
    await skip(0.5);
    await page.keyboard.up('ArrowRight');
    expect((await state()).x).toBeGreaterThan(0.8);
    await page.keyboard.down('ArrowLeft');
    await skip(1);
    await page.keyboard.up('ArrowLeft');
    expect((await state()).x).toBeLessThan(-0.8);

    // The rest she does by herself, as far as the second thing with something to say.
    await drive(true);
    while (!(await state()).load.includes('pearl')) await skip(0.4);
    await skip(0.6);
    expect((await state()).words).toEqual(['Oh, lovely.', 'Is this the queue?']);
    await photograph('pearl');
    while (!(await state()).over) await skip(0.5);
    const { load } = await state();
    expect(load.length).toBeGreaterThan(12);
    await skip(1.2);
    await photograph('heap');
    while (!(await state()).ended) await skip(0.5);
    await photograph('count');
    await expect(page.locator('.sled-end')).toContainText('Auntie Pearl');

    // Once more, straight into the first log with nothing to lose.
    await drive(false);
    await page.getByRole('button', { name: 'Again' }).click();
    expect(await state()).toMatchObject({ going: false, load: [], ended: false });
    await page.keyboard.press('Space');
    await page.keyboard.down('ArrowLeft');
    while ((await state()).s < 47) await skip(0.2);
    expect((await state()).load).toEqual([]);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    while ((await state()).x < -1.5) await skip(0.05);
    await page.keyboard.up('ArrowRight');
    let spun = false;
    for (let i = 0; i < 20 && !spun; i++) {
      await skip(0.1);
      spun = (await state()).spinning;
    }
    expect(spun).toBe(true);
    await skip(1.6);
    await photograph('look');
    expect(problems).toEqual([]);
  });
}
