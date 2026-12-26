import { expect, test } from '@playwright/test';

for (const [name, size] of [
  ['landscape', { width: 1180, height: 820 }],
  ['portrait', { width: 820, height: 1180 }],
] as const) {
  test(`three Owls to choose from, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      const harmless = /GPU stall due to ReadPixels|No available adapters|WebGPU is not available, running under WebGL2/;
      if (['error', 'warning'].includes(message.type()) && !harmless.test(message.text())) problems.push(message.text());
    });
    const drawn = () => page.waitForFunction(() => (window.__owls?.state().frame ?? 0) >= 2, undefined, { timeout: 60_000 });
    const skip = async (seconds: number) => {
      await page.evaluate((time) => window.__owls!.skip(time), seconds);
      await drawn();
    };
    const state = () => page.evaluate(() => window.__owls!.state());
    const press = (label: string) => page.getByRole('button', { name: label }).click();

    await page.setViewportSize(size);
    await page.goto('/owl-looks.html?test=1');
    await drawn();
    expect((await state()).owls.map(({ id }) => id)).toEqual(['gentleman', 'pale', 'guest']);
    await page.screenshot({ path: `screenshots/owls-${name}.png` });

    await press('Talk');
    await skip(1.4);
    expect((await state()).words).toEqual(['Good evening, little light.', 'Do keep moving.']);

    // They fly one at a time, and come home.
    await press('Fly');
    await skip(1.5);
    expect((await state()).owls.map(({ flying }) => flying)).toEqual([true, false, false]);
    await skip(15);
    for (const owl of (await state()).owls) expect(owl).toMatchObject({ act: 'perched', flying: false });

    // The middle one on its own, out at night.
    await page.mouse.click(size.width / 2, size.height / 2);
    await press('Out at night');
    await press('Swoop');
    await skip(0.7);
    expect(await state()).toMatchObject({ closeUp: 'pale', night: true });
    await page.screenshot({ path: `screenshots/owl-swoop-${name}.png` });
    await skip(0.6);
    expect((await state()).words[0]).toBe('I do beg your pardon.');
    await press('Sleep');
    await skip(5);
    expect((await state()).owls[1].act).toBe('asleep');
    expect(problems).toEqual([]);
  });
}
