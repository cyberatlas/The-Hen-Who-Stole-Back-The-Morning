import { expect, it, vi } from 'vitest';
import { Programme } from '../../src/core/programme';
import { tunes } from '../../src/music/places';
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
