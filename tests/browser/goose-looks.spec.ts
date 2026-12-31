import { expect, test } from '@playwright/test';

for (const [name, size] of [
  ['landscape', { width: 1180, height: 820 }],
  ['portrait', { width: 820, height: 1180 }],
] as const) {
  test(`three Colonels to choose from, ${name}`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      const harmless = /GPU stall due to ReadPixels|No available adapters|WebGPU is not available, running under WebGL2/;
      if (['error', 'warning'].includes(message.type()) && !harmless.test(message.text())) problems.push(message.text());
    });
    const drawn = () => page.waitForFunction(() => (window.__geese?.state().frame ?? 0) >= 2, undefined, { timeout: 60_000 });
    const skip = async (seconds: number) => {
      await page.evaluate((time) => window.__geese!.skip(time), seconds);
      await drawn();
    };
    const state = () => page.evaluate(() => window.__geese!.state());
    const press = (label: string) => page.getByRole('button', { name: label, exact: true }).click();
    const doing = async () => new Set((await state()).geese.map(({ act }) => act));

    await page.setViewportSize(size);
    await page.goto('/goose-looks.html?test=1');
    await drawn();
    expect((await state()).geese.map(({ id }) => id)).toEqual(['regular', 'campaigner', 'clerk']);
    await page.screenshot({ path: `screenshots/geese-${name}.png` });

    await press('Slide');
    await skip(1);
    for (const goose of (await state()).geese) expect(goose.sliding).toBe(true);
    await skip(4);
    for (const goose of (await state()).geese) expect(goose).toMatchObject({ act: 'guarding', sliding: false, x: 0, z: 0 });

    await press('Paperwork');
    await skip(1);
    expect((await state()).words[0]).toBe('Form nine. Crossing of ice,');
    expect(await doing()).toEqual(new Set(['offering']));
    await skip(6.5);
    expect(await doing()).toEqual(new Set(['stamping']));

    // The middle one on his own, out at night, with a hen on him.
    await page.mouse.click(size.width / 2, size.height / 2);
    await press('Out at night');
    await press('Sit on him');
    await skip(2.2);
    expect(await state()).toMatchObject({ closeUp: 'campaigner', night: true, words: ['Madam.', 'I am a colonel.'] });
    await page.screenshot({ path: `screenshots/goose-sat-on-${name}.png` });
    await press('Sleep');
    await skip(6);
    expect(await doing()).toEqual(new Set(['asleep']));
    expect(problems).toEqual([]);
  });
}
