import { expect, it } from 'vitest';
import { level, playsAt } from '../../src/music/arrange';
import { barnGrooves } from '../../src/music/barnGroove';
import type { Player } from '../../src/music/tunes';

const everyone: Player[] = ['bass', 'strings', 'box', 'sack', 'scoop', 'broom'];

it('is the full band when warm, and only the music box when cold', () => {
  for (const player of everyone) {
    for (const playing of [true, false]) {
      expect(level(player, playing, 1)).toBe(playing ? 1 : 0);
      expect(level(player, playing, 0)).toBe(player === 'box' ? 1 : 0);
    }
  }
});

it('loses the drums first, then the strings, then the bass', () => {
  expect(level('sack', true, 0.38)).toBe(0);
  expect(level('strings', true, 0.38)).toBeGreaterThan(0.8);
  expect(level('strings', true, 0.22)).toBe(0);
  expect(level('bass', true, 0.22)).toBeGreaterThan(0.8);
});

it('is still the whole band in the yard with the lantern beside her', () => {
  for (const player of everyone) expect(level(player, true, 0.6)).toBe(1);
});

it('lets players in and out by section, three times through the tune before it repeats', () => {
  const [asItWas, , , both] = barnGrooves;
  const section = (4 * 4 * 60) / both.beatsPerMinute;
  const who = (at: number) => everyone.filter((player) => playsAt(both, player, at));
  expect(who(0)).toEqual(['bass', 'broom']);
  expect(who(section - 0.01)).toEqual(['bass', 'broom']);
  expect(who(section + 0.01)).toEqual(['bass', 'strings', 'sack', 'broom']);
  expect(who(section * 12 + 0.01)).toEqual(who(0));
  expect(playsAt(asItWas, 'box', 0)).toBe(true);
});
