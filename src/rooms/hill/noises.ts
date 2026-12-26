import { seeded } from '../../core/random';
import type { Recipe } from '../../footsteps/styles';
import { loudness, tapOut } from '../../footsteps/voice';
import { tine } from '../../music/instruments';
import { hertz } from '../../music/score';

type Make = (rate: number) => Float32Array<ArrayBuffer>;

/** Two soft knocks on the inside of a shell. */
const knocking: Recipe = {
  stray: 0.01,
  layers: [
    { kind: 'knock', at: 0, soft: 7, notes: [[131, 0.16, 1], [392, 0.07, 0.5]] },
    { kind: 'knock', at: 0.2, soft: 7, notes: [[117, 0.16, 0.7], [350, 0.07, 0.35]] },
  ],
};
/** Eggshell giving way. */
const cracking: Recipe = {
  stray: 0.05,
  layers: [
    { kind: 'knock', at: 0, soft: 0.4, notes: [[1760, 0.04, 0.9], [3300, 0.02, 0.6]] },
    { kind: 'crumbs', at: 0.01, seconds: 0.16, count: 26, band: [1500, 6000], strength: 0.9 },
  ],
};
/** Somebody breathes out over a candle. */
const puffing: Recipe = {
  stray: 0.05,
  layers: [{ kind: 'brush', at: 0, seconds: 0.26, band: [500, 2600], strength: 0.8, swell: 0.25 }],
};

export const knock: Make = (rate) => tapOut(knocking, 7001, 0, rate, 0.05, 0.004);
export const crack = (take: number): Make => (rate) => tapOut(cracking, 7103 + take * 7919, take, rate, 0.05, 0.01);
export const puff: Make = (rate) => tapOut(puffing, 7207, 0, rate, 0.03);

/** One steel tooth of the music box. */
const tooth = (note: string, seconds: number, volume: number): Make => (rate) => {
  const samples = new Float32Array(Math.round((seconds + 1.8) * rate));
  tine(samples, rate, 0.005, hertz(note), seconds, 1);
  const gain = volume / loudness(samples, rate);
  return samples.map((value) => value * gain);
};
/** One for each fleck that gets home, climbing. */
export const homes: Make[] = ['G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5'].map((note) => tooth(note, 1.6, 0.055));
/** The note that "Winding down" has never reached. */
export const lastNote: Make = tooth('C5', 3.5, 0.09);

/** A few ordinary small birds, one after another and then over each other. */
export const birdsong: Make = (rate) => {
  const samples = new Float32Array(Math.round(rate * 11));
  const rand = seeded(1213);
  const chirp = (at: number, from: number, to: number, seconds: number, loud: number) => {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    let phase = 0;
    for (let i = 0; i < count && first + i < samples.length; i++) {
      const through = i / count;
      phase += (2 * Math.PI * (from + (to - from) * through + Math.sin(through * 40) * 60)) / rate;
      samples[first + i] += Math.sin(phase) * loud * Math.sin(through * Math.PI) ** 1.5;
    }
  };
  /** Each bird has one tune and keeps to it. */
  const birds = [
    { from: 0.1, every: 2.3, song: [[0, 3100, 3700, 0.09], [0.13, 3700, 2900, 0.12], [0.3, 3000, 3500, 0.08], [0.41, 3500, 2700, 0.16]], loud: 1 },
    { from: 2.6, every: 1.9, song: [[0, 4300, 3900, 0.06], [0.09, 4300, 3900, 0.06], [0.18, 4300, 3900, 0.06], [0.27, 4400, 3700, 0.1]], loud: 0.55 },
    { from: 4.4, every: 2.9, song: [[0, 2300, 2350, 0.22], [0.3, 1900, 1920, 0.3]], loud: 0.6 },
  ];
  for (const { from, every, song, loud } of birds) {
    for (let start = from; start < 9.8; start += every * (0.85 + rand() * 0.3)) {
      for (const [at, low, high, long] of song) chirp(start + at, low, high, long, loud * (0.8 + rand() * 0.3));
    }
  }
  const gain = 0.07 / loudness(samples, rate);
  return samples.map((value, i) => value * gain * Math.min(1, (samples.length - 1 - i) / (rate * 1.2)));
};
