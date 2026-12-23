import { expect, test, type Page } from '@playwright/test';

const maude = (page: Page) => page.evaluate(() => window.__game!.state().maude);

async function open(page: Page, query: string): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/${query}`);
  await page.waitForFunction(() => (window.__game?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
  return problems;
}

/** Waits for her to cover some ground, because test machines draw slowly. */
async function walksFrom(page: Page, start: { x: number; z: number }): Promise<void> {
  await page.waitForFunction(
    ({ x, z }) => {
      const now = window.__game!.state().maude;
      return Math.hypot(now.x - x, now.z - z) > 0.7;
    },
    start,
    { timeout: 40_000 },
  );
}

test('Maude walks with the keyboard, and stops', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  const problems = await open(page, '?test=1');
  const start = await maude(page);
  await page.keyboard.down('ArrowRight');
  await walksFrom(page, start);
  await page.screenshot({ path: 'screenshots/walk-landscape.png' });
  const walking = await maude(page);
  // Right on screen runs along the floor towards +x and away from +z.
  expect(walking.x).toBeGreaterThan(start.x);
  expect(walking.z).toBeLessThan(start.z);
  expect(walking.pose).toBeGreaterThan(start.pose);
  // The camera has come along.
  const { x, y } = await page.evaluate(() => window.__game!.state().maudeOnScreen);
  expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(0.7);
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => window.__game!.state().maude.speed === 0, undefined, { timeout: 20_000 });
  expect(problems).toEqual([]);
});

test('Maude walks with a thumb on the left half, upright, and the compare button works', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const problems = await open(page, '?test=1&compare=1');
  const start = await maude(page);

  // The right half is kept for the buttons to come.
  await page.mouse.move(700, 900);
  await page.mouse.down();
  await expect(page.locator('.stick')).toBeHidden();
  await page.mouse.up();

  await page.mouse.move(200, 900);
  await page.mouse.down();
  await page.mouse.move(200, 990, { steps: 3 });
  await expect(page.locator('.stick')).toBeVisible();
  await walksFrom(page, start);
  await page.screenshot({ path: 'screenshots/walk-portrait.png' });
  await page.mouse.up();
  await expect(page.locator('.stick')).toBeHidden();
  expect((await maude(page)).z).toBeGreaterThan(start.z);

  const button = page.getByRole('button', { name: 'Movement: smooth' });
  await button.click();
  await expect(page.getByRole('button', { name: 'Movement: stepped' })).toBeVisible();
  expect(problems).toEqual([]);
});
