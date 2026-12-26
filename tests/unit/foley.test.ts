import { describe, expect, it, vi } from 'vitest';
import { Ear } from '../../src/foley/ear';
import { Foley, noise } from '../../src/foley/foley';
import { noises, type NoiseName } from '../../src/foley/noises';
import { loudness } from '../../src/footsteps/voice';

const RATE = 22050;
const names = Object.keys(noises) as NoiseName[];

describe('handmade noises', () => {
  it.each(names)('%s can be heard on small speakers, and is over soon', (name) => {
    const samples = noise(name, 0, RATE);
    expect(samples.every((sample) => Number.isFinite(sample) && Math.abs(sample) <= 0.71)).toBe(true);
    const wanted = noises[name].volume;
    expect(loudness(samples, RATE)).toBeGreaterThan(wanted * 0.6);
    expect(loudness(samples, RATE)).toBeLessThan(wanted * 1.3);
    expect(samples.length / RATE).toBeLessThan(2.5);
    // It ends in silence, not in a click.
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(1e-3);
  });

  it('are the same each time, and different from take to take', () => {
    expect(noise('peck', 1, RATE)).toEqual(noise('peck', 1, RATE));
    expect(noise('peck', 1, RATE)).not.toEqual(noise('peck', 2, RATE));
  });

  it('are all made ahead of time, one a frame', () => {
    const prepare = vi.fn();
    const foley = new Foley({ prepare, playOver: () => true });
    expect(prepare).not.toHaveBeenCalled();
    for (let i = 0; i < 400; i++) foley.practise();
    const made = new Set(prepare.mock.calls.map(([key]) => key as string));
    expect(made.size).toBe(prepare.mock.calls.length);
    for (const name of names) expect(made).toContain(`${name} 0`);
  });

  it('come once, as something starts', () => {
    const play = vi.fn();
    const ear = new Ear(play);
    // What is already so when the game begins makes no noise.
    for (const now of [true, true, false, true, true]) ear.starts('clonk', now);
    expect(play).toHaveBeenCalledExactlyOnceWith('clonk');
  });
});
