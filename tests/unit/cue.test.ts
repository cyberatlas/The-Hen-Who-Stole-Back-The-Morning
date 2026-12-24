import { expect, it, vi } from 'vitest';
import { Cue } from '../../src/core/cue';

it('holds the scene until it can be heard, and plays it once', () => {
  const sound = { awake: false };
  const begin = vi.fn();
  const cue = new Cue(sound, begin);
  cue.update(5);
  cue.ask();
  cue.ask();
  cue.update(0.5);
  expect(begin).not.toHaveBeenCalled();
  sound.awake = true;
  cue.update(0.1);
  cue.update(0.1);
  expect(begin).toHaveBeenCalledTimes(1);
});

it('goes on in silence if the sound never wakes', () => {
  const begin = vi.fn();
  const cue = new Cue({ awake: false }, begin);
  cue.ask();
  cue.update(1.9);
  expect(begin).not.toHaveBeenCalled();
  cue.update(0.2);
  expect(begin).toHaveBeenCalledTimes(1);
});
