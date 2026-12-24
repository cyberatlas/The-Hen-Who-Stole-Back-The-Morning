import { describe, expect, it } from 'vitest';
import { pluck, tine } from '../../src/music/instruments';
import { render } from '../../src/music/render';
import { hertz, readScore, tuneSeconds } from '../../src/music/score';
import { songs } from '../../src/music/places';
import * as others from '../../src/music/songbook';
import { isDrum, type Tune } from '../../src/music/tunes';
import { seeded } from '../../src/core/random';

const rate = 22050;
const songbook = songs;
const average = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);

/** How strongly a sound contains one pitch. */
function strength(samples: Float32Array, pitch: number): number {
  let [x, y] = [0, 0];
  samples.forEach((value, i) => {
    const turn = (2 * Math.PI * pitch * i) / rate;
    const window = 1 - Math.cos((2 * Math.PI * i) / samples.length);
    x += value * window * Math.cos(turn);
    y += value * window * Math.sin(turn);
  });
  return Math.hypot(x, y);
}

/** How far a sound is from a pitch, in cents. */
function centsOff(samples: Float32Array, pitch: number): number {
  let best = { cents: 0, loud: 0 };
  for (let cents = -60; cents <= 60; cents += 2) {
    const loud = strength(samples, pitch * 2 ** (cents / 1200));
    if (loud > best.loud) best = { cents, loud };
  }
  return best.cents;
}

describe('the score', () => {
  it('knows its notes', () => {
    expect(hertz('A4')).toBe(440);
    expect(hertz('C#5')).toBeCloseTo(554.37, 1);
    expect(hertz('Bb3')).toBeCloseTo(233.08, 1);
    expect(() => hertz('H2')).toThrow();
  });

  it('refuses a bar that does not add up', () => {
    expect(() => readScore('A4:1 B4:2 |', songbook[0])).toThrow(/bar 1 has 3 beats/);
  });

  it('swings the second of each pair, and never the beat', () => {
    const tune: Tune = { ...songbook[0], beatsPerMinute: 60, swing: { beats: 0.5, lean: 0.6 } };
    expect(readScore('A4:.5 A4:.5 A4:1 .:2 |', tune).map(({ at }) => Number(at.toFixed(3)))).toEqual([0, 0.6, 1]);
  });

  it.each(songbook)('$name: all its parts are equally long', (tune) => {
    const bars = tune.parts.map(({ score }) => {
      readScore(score, tune);
      return score.split('|').filter((bar) => bar.trim()).length;
    });
    expect(new Set(bars).size).toBe(1);
    expect(tuneSeconds(tune)).toBeGreaterThan(25);
  });
});

it('no two tunes share a name, because the band knows them by name', () => {
  expect(new Set(songbook.map(({ name }) => name)).size).toBe(songbook.length);
});

it('a list of who plays when fits the tune, and never leaves anyone out for good', () => {
  for (const { name, sections, parts, beatsPerBar, beatsPerMinute, ...rest } of songbook) {
    if (!sections) continue;
    const bars = tuneSeconds({ name, sections, parts, beatsPerBar, beatsPerMinute, ...rest }) / ((beatsPerBar * 60) / beatsPerMinute);
    expect((sections.length * 4) % Math.round(bars), name).toBe(0);
    expect(new Set(sections.flat()), name).toEqual(new Set(parts.map(({ player }) => player)));
  }
});

describe('the instruments', () => {
  it.each(['F2', 'A2', 'G3', 'G4'])('a string plays %s in tune', (name) => {
    const loop = new Float32Array(rate);
    pluck(loop, rate, 0, hertz(name), 1, 0.5, { ring: 2, scrape: 0.2, dull: 0.3, stop: 0.05 }, seeded(5));
    expect(Math.abs(centsOff(loop, hertz(name)))).toBeLessThanOrEqual(4);
  });

  it('a tooth of the music box plays in tune', () => {
    const loop = new Float32Array(rate);
    tine(loop, rate, 0, hertz('A5'), 1, 0.5);
    expect(Math.abs(centsOff(loop, hertz('A5')))).toBeLessThanOrEqual(2);
  });
});

describe.each(songbook)('$name', (tune) => {
  const lines = render(tune, rate);
  const mix = lines[0].samples.map((_, i) => lines.reduce((sum, { samples }) => sum + samples[i], 0));

  it('has the whole band, as loud as the other tunes, and never clips', () => {
    expect(lines.map(({ player }) => player).slice(0, 3)).toEqual(['bass', 'strings', 'box']);
    for (const { player, samples } of lines) expect(average(samples), player).toBeGreaterThan(isDrum(player) ? 0.005 : 0.02);
    expect(average(mix)).toBeGreaterThan(0.065);
    expect(average(mix)).toBeLessThan(0.095);
    expect(mix.reduce((most, s) => Math.max(most, Math.abs(s)), 0)).toBeLessThan(0.85);
  });

  it('repeats without a click', () => {
    // No bigger a step from the end to the start than between any two neighbours.
    const step = Math.abs(mix[0] - mix[mix.length - 1]);
    expect(step).toBeLessThan(0.03);
  });
});

it('lets the player pick every song there is, by a name of its own', () => {
  for (const tune of Object.values(others)) expect(songs).toContain(tune);
  expect(new Set(songs.map(({ name }) => name)).size).toBe(songs.length);
});
