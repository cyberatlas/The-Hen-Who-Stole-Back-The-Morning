import { expect, test, type Page } from '@playwright/test';

const state = (page: Page) => page.evaluate(() => window.__game!.state());

async function open(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/?test=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

const becomes = (page: Page, holding: string | null) =>
  page.waitForFunction((wanted) => {
    const { maude } = window.__game!.state();
    return maude.holding === wanted && !maude.pecking;
  }, holding, { timeout: 40_000 });

/** Up the screen and to the right is where the lantern hangs. */
async function walkToLantern(page: Page): Promise<void> {
  // Small pictures draw faster on a test machine.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 240, height: 180 });
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.__game!.state().maude.x > 2.6, undefined, { timeout: 40_000 });
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.__game!.state().maude.inReach === 'lantern', undefined, { timeout: 40_000 });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('ArrowUp');
  await page.setViewportSize(size);
}

test('a peck takes the lantern, its light comes along, and another puts it down', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  const problems = await open(page);
  const peg = (await state(page)).lantern;
  await expect(page.locator('.peck')).toBeHidden();
  await walkToLantern(page);
  await expect(page.locator('.key-slip')).toBeVisible();
  await page.screenshot({ path: 'screenshots/lantern-hint.png' });

  await page.keyboard.press('e');
  await becomes(page, 'lantern');
  await expect(page.locator('.key-slip')).toBeHidden();
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(({ z }) => window.__game!.state().lantern.z > z + 1.5, peg, { timeout: 40_000 });
  await page.keyboard.up('ArrowDown');
  await page.screenshot({ path: 'screenshots/lantern-carried.png' });

  await page.keyboard.press('Enter');
  await becomes(page, null);
  const { lantern, maude } = await state(page);
  expect(lantern.y).toBeLessThan(0.6);
  expect(lantern.intensity).toBeGreaterThan(0);
  expect(maude.inReach).toBe('lantern');
  await page.screenshot({ path: 'screenshots/lantern-down.png' });
  expect(problems).toEqual([]);
});

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone-sideways', 844, 390],
] as const) {
  test(`the Peck button sits under the right thumb and works, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems = await open(page);
    await walkToLantern(page);
    await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: width - 5, clientY: 5 });
    const button = page.getByRole('button', { name: 'Peck' });
    await expect(button).toBeVisible();
    await expect(page.locator('.key-slip')).toBeHidden();
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThan(width / 2);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);

    await button.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 8 });
    await becomes(page, 'lantern');
    await page.screenshot({ path: `screenshots/lantern-touch-${name}.png` });
    expect(problems).toEqual([]);
  });
}
