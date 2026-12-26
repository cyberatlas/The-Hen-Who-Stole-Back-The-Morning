import { expect, test } from '@playwright/test';

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-sideways', 844, 390]] as const) {
  test(`the title hangs over the coop until the first tap, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1&opening=1');
    await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    const title = page.getByRole('heading', { name: 'The Hen Who Stole Back the Morning' });
    await expect(title).toBeAttached();
    await expect(page.locator('.controls button')).toBeHidden();
    for (const letter of await title.locator('i').all()) {
      const box = (await letter.boundingBox())!;
      expect(box.x).toBeGreaterThan(-6);
      expect(box.x + box.width).toBeLessThan(width + 6);
      expect(box.y + box.height).toBeLessThan(height * 0.6);
    }
    await page.screenshot({ path: `screenshots/title-${name}.png` });
    const state = () => page.evaluate(() => window.__game!.state());
    expect(await state()).toMatchObject({ title: 1, reginald: { beat: null } });

    await page.mouse.click(width - 20, height - 20);
    await expect(page.locator('.invitation')).toHaveCount(0);
    await page.evaluate(() => window.__game!.skip(2));
    // On its way in, high over the open side of the room.
    expect((await state()).title).toBeLessThan(1);
    expect((await state()).title).toBeGreaterThan(0);
    await page.evaluate(() => window.__game!.skip(2.5));
    await expect(title).toHaveCount(0);
    await expect(page.locator('.controls button')).toBeVisible();
    const after = await state();
    expect(after.title).toBe(0);
    expect(after.reginald.beat).not.toBeNull();
    expect(problems).toEqual([]);
  });
}
