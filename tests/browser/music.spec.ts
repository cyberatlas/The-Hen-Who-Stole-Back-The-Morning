import { expect, test, type Page } from '@playwright/test';

const music = (page: Page) => page.evaluate(() => window.__game!.state().music);
const loudness = (page: Page) => page.evaluate(() => (window as unknown as { loudness: () => number }).loudness());

async function open(page: Page, width: number, height: number): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  // Listens in on everything on its way to the speaker.
  await page.addInitScript(() => {
    const ears = new Map<BaseAudioContext, AnalyserNode>();
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) {
        if (!ears.has(this.context)) ears.set(this.context, new AnalyserNode(this.context, { fftSize: 32768 }));
        connect.call(this, ears.get(this.context)!);
      }
      return connect.call(this, to);
    } as typeof AudioNode.prototype.connect;
    (window as unknown as { loudness: () => number }).loudness = () => {
      let most = 0;
      for (const ear of ears.values()) {
        const samples = new Float32Array(ear.fftSize);
        ear.getFloatTimeDomainData(samples);
        most = Math.max(most, Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length));
      }
      return most;
    };
  });
  await page.setViewportSize({ width, height });
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__game?.state().music.tune, undefined, { timeout: 60_000 });
  return problems;
}

test('the band waits for a tap, hushes for Reginald and leaves his crow alone', async ({ page }) => {
  const problems = await open(page, 360, 300);
  expect((await music(page)).tune).toBe('Barn groove');
  expect((await music(page)).playing).toBe(false);
  await page.mouse.click(20, 280);
  await expect.poll(async () => (await music(page)).playing, { timeout: 20_000 }).toBe(true);
  await expect.poll(() => loudness(page), { timeout: 20_000 }).toBeGreaterThan(0.02);

  await page.evaluate(() => window.__game!.crow());
  await expect.poll(async () => (await music(page)).playing, { timeout: 20_000 }).toBe(false);
  await page.waitForFunction(() => window.__game!.state().reginald.heard === 1, undefined, { timeout: 60_000 });
  // Nothing happens, and nobody plays over it.
  await page.waitForFunction(() => window.__game!.state().reginald.beat === 'listen', undefined, { timeout: 60_000 });
  await expect.poll(() => loudness(page), { timeout: 5_000 }).toBeLessThan(0.002);
  expect((await music(page)).playing).toBe(false);
  // The rest of the scene goes by at once, or a slow test machine takes minutes over it.
  await expect.poll(async () => {
    await page.evaluate(() => window.__game!.skip(1));
    return (await music(page)).playing;
  }, { timeout: 60_000 }).toBe(true);
  expect((await page.evaluate(() => window.__game!.state())).reginald.words).toEqual([]);
  expect(problems).toEqual([]);
});

for (const [name, width, height] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-sideways', 844, 390]] as const) {
  test(`a paper slip names the song and lets you pick another, ${name}`, async ({ page }) => {
    const problems = await open(page, width, height);
    const slip = page.getByRole('button', { name: /^(Auto music|Your pick):/ });
    await expect(slip).toHaveText('Auto music: Barn groove');
    await slip.click();
    await slip.click();
    await slip.click();
    await expect(slip).toHaveText('Your pick: Tiptoe');
    await page.screenshot({ path: `screenshots/music-${name}.png` });
    await expect.poll(() => music(page), { timeout: 30_000 }).toEqual({ place: 'coop', tune: 'Tiptoe', playing: true });
    for (let i = 0; i < 5; i++) await slip.click();
    await expect(slip).toHaveText('Auto music: Barn groove');
    await expect.poll(() => music(page), { timeout: 30_000 }).toEqual({ place: 'coop', tune: 'Barn groove', playing: true });
    expect(problems).toEqual([]);
  });
}
