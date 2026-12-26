import { expect, it } from 'vitest';
import { loudness } from '../../src/footsteps/voice';
import { birdsong, crack, homes, knock, lastNote, puff } from '../../src/rooms/hill/noises';

it('makes every sound on the hill audible, soft and clean', () => {
  const rate = 22050;
  for (const [name, make] of Object.entries({ birdsong, crack: crack(0), knock, lastNote, puff, first: homes[0], last: homes[6] })) {
    const samples = make(rate);
    expect(samples.every(Number.isFinite), name).toBe(true);
    expect(loudness(samples, rate), name).toBeGreaterThan(0.015);
    expect(samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0), name).toBeLessThan(0.75);
  }
});
