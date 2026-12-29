import { expect, it, vi } from 'vitest';
import { Programme } from '../../src/core/programme';
import { songs, tunes } from '../../src/music/places';
import type { Tune } from '../../src/music/tunes';

function setUp() {
  const band = { learn: vi.fn<(tunes: Tune[]) => void>(), play: vi.fn<(tune: Tune | null) => void>() };
  const programme = new Programme(band);
  return { band, programme, playing: () => band.play.mock.lastCall![0]?.name ?? null };
}
const { coop, yard, porch } = tunes;

it('learns a tune for every place, and starts in the coop', () => {
  const { band, playing } = setUp();
  expect(band.learn).toHaveBeenCalledWith([coop, yard, porch]);
  expect(playing()).toBe(coop.name);
});

it('changes the tune outside, but not for a hen who dithers on the doorstep', () => {
  const { programme, playing } = setUp();
  for (let i = 0; i < 10; i++) {
    programme.update('yard', 0.9);
    programme.update('coop', 0.1);
  }
  expect(playing()).toBe(coop.name);
  programme.update('yard', 0.9);
  programme.update('yard', 0.9);
  expect(playing()).toBe(yard.name);
  programme.update('porch', 2);
  expect(playing()).toBe(porch.name);
  programme.update('coop', 2);
  expect(playing()).toBe(coop.name);
});

it('goes through every song and back to automatic, whatever is playing', () => {
  for (const place of ['coop', 'yard', 'porch'] as const) {
    const { programme } = setUp();
    programme.update(place, 2);
    const picked = songs.map(() => (programme.next(), programme.song));
    expect(picked[0]).not.toBe(tunes[place]);
    expect(new Set(picked).size).toBe(songs.length);
    expect(programme.automatic).toBe(false);
    programme.next();
    expect(programme.automatic).toBe(true);
    expect(programme.song).toBe(tunes[place]);
  }
});

it('keeps the song the player picked wherever she goes, until it is automatic again', () => {
  const { band, programme, playing } = setUp();
  band.learn.mockClear();
  // Tapping past one: the band only learns the song they stop at.
  programme.next();
  programme.update('coop', 0.1);
  programme.next();
  programme.update('coop', 0.6);
  const own = programme.song;
  expect(band.learn.mock.calls).toEqual([[[own, coop]]]);
  expect(playing()).toBe(own.name);
  programme.update('yard', 2);
  expect(playing()).toBe(own.name);
  while (!programme.automatic) programme.next();
  programme.update('yard', 0.6);
  expect(playing()).toBe(yard.name);
  expect(band.learn).toHaveBeenLastCalledWith([yard, coop, porch]);
});

it('learns the tune of the field only when she gets there, and those of the farm when she is back', () => {
  const { band, programme, playing } = setUp();
  programme.update('porch', 2);
  expect(band.learn).toHaveBeenCalledTimes(1);
  programme.update('stubble', 2);
  expect(band.learn).toHaveBeenLastCalledWith([tunes.stubble]);
  expect(playing()).toBe(tunes.stubble.name);
  programme.update('porch', 2);
  expect(band.learn).toHaveBeenLastCalledWith([porch, coop, yard]);
  expect(playing()).toBe(porch.name);
});
