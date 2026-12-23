import { expect, test } from '@playwright/test';

for (const [name, size] of [
  ['landscape', { width: 1180, height: 820 }],
  ['portrait', { width: 820, height: 1180 }],
] as const) {
  test(`three Maudes stand side by side, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      const harmless = /GPU stall due to ReadPixels|No available adapters|WebGPU is not available, running under WebGL2/;
      if (['error', 'warning'].includes(message.type()) && !harmless.test(message.text())) problems.push(message.text());
    });
    await page.setViewportSize(size);
    await page.goto('/maude.html?test=1');
    await page.waitForFunction(() => (window.__showcase?.state().frame ?? 0) > 3, undefined, { timeout: 60_000 });
    await page.screenshot({ path: `screenshots/maudes-${name}.png` });
    expect(await page.evaluate(() => window.__showcase!.state().hens)).toHaveLength(3);

    // Tap the middle hen to come closer, and again to go back.
    const middle = { x: size.width / 2, y: size.height / 2 };
    await page.mouse.click(middle.x, middle.y);
    expect(await page.evaluate(() => window.__showcase!.state().closeUp)).toBe('errand');
    await page.mouse.click(middle.x, middle.y);
    expect(await page.evaluate(() => window.__showcase!.state().closeUp)).toBeNull();

    // Drag to turn them.
    const before = await page.evaluate(() => window.__showcase!.state().turn);
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + 120, middle.y, { steps: 3 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.__showcase!.state().turn)).toBeGreaterThan(before + 0.5);
    expect(problems).toEqual([]);
  });
}
