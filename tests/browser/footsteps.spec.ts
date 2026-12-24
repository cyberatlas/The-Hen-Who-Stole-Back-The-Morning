import { expect, test } from '@playwright/test';

for (const [name, size] of [
  ['tablet', { width: 1180, height: 820 }],
  ['phone', { width: 390, height: 844 }],
] as const) {
  test(`footsteps can be compared, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(message.text());
    });
    await page.setViewportSize(size);
    await page.goto('/steps.html?test=1');
    const heard = () => page.evaluate(() => window.__steps!.heard.slice());

    await page.getByRole('button', { name: 'Cork and felt, straw' }).click();
    await expect.poll(async () => (await heard()).length).toBeGreaterThan(4);
    // Another style, without stopping, and Reginald on top.
    await page.getByRole('button', { name: 'Reginald crows' }).click();
    await page.getByRole('button', { name: 'Real little feet, snow' }).click();
    await expect.poll(async () => (await heard()).filter(({ style, surface }) => style === 'claws' && surface === 'snow').length).toBeGreaterThan(4);
    await page.screenshot({ path: `screenshots/footsteps-${name}.png` });
    await page.getByRole('button', { name: 'Stop' }).click();
    expect(await page.evaluate(() => window.__steps!.walking())).toBe(false);

    // The whole walk crosses every ground and ends by itself.
    const before = (await heard()).length;
    await page.getByRole('button', { name: 'The little band, from the nest to the porch' }).click();
    await expect.poll(() => page.evaluate(() => window.__steps!.walking()), { timeout: 60_000 }).toBe(false);
    const steps = await heard();
    expect([...new Set(steps.slice(before).map(({ surface }) => surface))]).toEqual(['straw', 'boards', 'snow', 'porch']);
    for (const surface of ['boards', 'straw', 'porch', 'snow']) {
      const takes = steps.filter((step) => step.surface === surface).map(({ take }) => take);
      takes.forEach((take, i) => expect(take).not.toBe(takes[i - 1]));
    }
    // Nothing runs off the side of the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}
