import { expect, it, vi } from 'vitest';
import { Programme } from '../../src/core/programme';
import { choices } from '../../src/music/places';
import type { Tune } from '../../src/music/tunes';

function setUp() {
  const band = { learn: vi.fn<(tunes: Tune[]) => void>(), play: vi.fn<(tune: Tune | null) => void>() };
  const programme = new Programme(band);
  return { band, programme, playing: () => band.play.mock.lastCall![0]?.name ?? null };
}
const { coop, yard, porch } = choices;

it('learns a tune for every place, and starts in the coop', () => {
  const { band, playing } = setUp();
  expect(band.learn).toHaveBeenCalledWith([coop[0], yard[0], porch[0]]);
  expect(playing()).toBe(coop[0].name);
});

it('changes the tune outside, but not for a hen who dithers on the doorstep', () => {
  const { programme, playing } = setUp();
  for (let i = 0; i < 10; i++) {
    programme.update('yard', 0.9);
    programme.update('coop', 0.1);
  }
  expect(playing()).toBe(coop[0].name);
  programme.update('yard', 0.9);
  programme.update('yard', 0.9);
  expect(playing()).toBe(yard[0].name);
});

it('goes through one place’s tunes and silence, and leaves the other places alone', () => {
  const { band, programme, playing } = setUp();
  programme.update('yard', 2);
  const heard = yard.map(() => (programme.next(), playing()));
  expect(heard).toEqual([...yard.slice(1).map(({ name }) => name), null]);
  expect(band.learn).toHaveBeenLastCalledWith([coop[0], porch[0]]);
  programme.next();
  expect(playing()).toBe(yard[0].name);
  programme.update('coop', 2);
  expect(playing()).toBe(coop[0].name);
});
