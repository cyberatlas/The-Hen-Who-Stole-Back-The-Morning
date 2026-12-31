import { seeded } from './craft';

interface Note {
  /** Seconds from the start of the sound. */
  at: number;
  seconds: number;
  /** Its pitch, in hertz. */
  from: number;
  to: number;
  /** 0 to 1. */
  push?: number;
}

interface Call {
  volume: number;
  /** Seconds in all, with what comes back over the ice. */
  seconds: number;
  /** How much of it comes back, and how many seconds later. */
  echo: [amount: number, late: number];
  notes: Note[];
}

/** The Colonel's voice: an old car horn that has read the regulations. */
const calls = {
  /** Two notes, the second one higher: a goose who has seen somebody without a form. */
  honk: { volume: 0.06, seconds: 1.35, echo: [0.22, 0.27], notes: [
    { at: 0.02, seconds: 0.26, from: 330, to: 292 },
    { at: 0.33, seconds: 0.46, from: 440, to: 372 },
  ] },
  /** The one that brings icicles down. */
  bellow: { volume: 0.1, seconds: 2.7, echo: [0.42, 0.34], notes: [
    { at: 0.02, seconds: 0.16, from: 262, to: 294 },
    { at: 0.24, seconds: 1.5, from: 466, to: 349 },
  ] },
  /** "In how many copies?" */
  papers: { volume: 0.05, seconds: 1.35, echo: [0.05, 0.2], notes: [
    { at: 0.02, seconds: 0.09, from: 247, to: 233, push: 0.7 }, { at: 0.15, seconds: 0.08, from: 262, to: 247, push: 0.7 },
    { at: 0.27, seconds: 0.18, from: 311, to: 262 }, { at: 0.58, seconds: 0.08, from: 262, to: 262, push: 0.7 },
    { at: 0.7, seconds: 0.34, from: 294, to: 392 },
  ] },
  /** To himself, over a form. */
  mutter: { volume: 0.03, seconds: 1.4, echo: [0, 0.2], notes: [
    { at: 0.02, seconds: 0.1, from: 196, to: 185 }, { at: 0.16, seconds: 0.08, from: 208, to: 196 }, { at: 0.28, seconds: 0.2, from: 185, to: 165 },
    { at: 0.68, seconds: 0.08, from: 196, to: 208 }, { at: 0.8, seconds: 0.34, from: 185, to: 147 },
  ] },
  /** Somebody has sat on him. */
  well: { volume: 0.05, seconds: 0.95, echo: [0.05, 0.2], notes: [
    { at: 0.02, seconds: 0.12, from: 294, to: 523 }, { at: 0.24, seconds: 0.36, from: 349, to: 220 },
  ] },
  /** Relieved at last. One breath, with a very small honk at the end of it. */
  snore: { volume: 0.022, seconds: 1.9, echo: [0, 0.2], notes: [
    { at: 0.05, seconds: 0.9, from: 98, to: 123, push: 0.7 }, { at: 1.25, seconds: 0.2, from: 330, to: 262, push: 0.5 },
  ] },
} satisfies Record<string, Call>;

export type GooseCall = keyof typeof calls;
export const gooseCallNames = Object.keys(calls) as GooseCall[];

/** Where the honk rings, in hertz: how wide and how strong. */
const RINGS = [[900, 260, 1], [1750, 380, 0.75], [2900, 520, 0.35]] as const;

/** A honk from over the ice, with a little of it coming back. */
export const gooseHonk = (rate: number): Float32Array<ArrayBuffer> => gooseCall('honk', rate);

/** Samples from -1 to 1. */
export function gooseCall(name: GooseCall, rate: number): Float32Array<ArrayBuffer> {
  const { volume, seconds: whole, echo, notes }: Call = calls[name];
  const samples = new Float32Array(Math.round(rate * whole));
  const rand = seeded(907);
  for (const { at, seconds, from, to, push = 1 } of notes) {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    let phase = 0;
    let rough = 0;
    for (let i = 0; i < count; i++) {
      const through = i / count;
      rough += (rand() * 2 - 1 - rough) * 0.02;
      // It cracks upwards at the start, as geese do.
      const crack = 1 + 0.16 * Math.exp(-through * 22);
      const pitch = (from + (to - from) * through) * crack * (1 + rough * 0.05);
      phase += (pitch / rate) * Math.PI * 2;
      let value = 0;
      for (let k = 1; k * pitch < 5200; k++) {
        const strength = RINGS.reduce((sum, [centre, width, gain]) => sum + gain / (1 + ((k * pitch - centre) / width) ** 2), 0.03);
        value += (Math.sin(phase * k + k * 0.7) * strength) / k ** 0.25;
      }
      const shape = Math.min(1, through / 0.06) * Math.min(1, (1 - through) / 0.4);
      samples[first + i] += value * shape * (1 + rough * 0.6) * push;
    }
  }
  const back = Math.round(rate * echo[1]);
  for (let i = samples.length - 1; i >= back; i--) samples[i] += samples[i - back] * echo[0];
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * volume) / loudness)));
}
