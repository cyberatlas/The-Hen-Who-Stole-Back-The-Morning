import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setViewportSize({ width, height });
  await page.goto('/?test=1&compare=1');
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

for (const [name, width, height] of [
  ['landscape', 1180, 820],
  ['portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone-sideways', 844, 390],
] as const) {
  test(`the controls tag opens clear of the other tag, ${name}`, async ({ page }) => {
    const problems = await open(page, width, height);
    const tag = page.getByRole('button', { name: 'Controls' });
    await expect(tag).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#controls-sheet')).toBeHidden();

    await tag.click();
    await expect(tag).toHaveAttribute('aria-expanded', 'true');
    // The touch reminder is the tallest. Measure it once it has unfolded.
    await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: width - 5, clientY: height / 2 });
    await page.locator('#controls-sheet').evaluate((element) => Promise.all(element.getAnimations().map(({ finished }) => finished)));
    const sheet = (await page.locator('#controls-sheet').boundingBox())!;
    const other = (await page.getByRole('button', { name: /Movement/ }).boundingBox())!;
    expect(sheet.x + sheet.width).toBeLessThan(width / 2);
    expect(sheet.y + sheet.height).toBeLessThan(height);
    expect(sheet.x + sheet.width < other.x || sheet.y > other.y + other.height).toBe(true);
    await page.screenshot({ path: `screenshots/controls-${name}.png` });

    await tag.click();
    await expect(page.locator('#controls-sheet')).toBeHidden();
    expect(problems).toEqual([]);
  });
}

test('keys open and fold it, and a thumb on the open sheet still walks her', async ({ page }) => {
  const problems = await open(page, 820, 1180);
  const tag = page.getByRole('button', { name: 'Controls' });
  const sheet = page.locator('#controls-sheet');

  await tag.focus();
  await page.keyboard.press('Enter');
  await expect(sheet).toContainText('WASD or arrow keys');
  await page.screenshot({ path: 'screenshots/controls-keys.png' });
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  await page.keyboard.press('Space');
  await expect(sheet).toBeVisible();
  // A finger changes it to the touch controls.
  await page.locator('#game').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 700, clientY: 900 });
  await expect(sheet).toContainText('Drag anywhere on the left half');
  await expect(sheet).not.toContainText('WASD');
  await page.screenshot({ path: 'screenshots/controls-touch.png' });

  const box = (await sheet.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60, { steps: 3 });
  await expect(page.locator('.stick')).toBeVisible();
  await page.mouse.up();
  expect(problems).toEqual([]);
});
