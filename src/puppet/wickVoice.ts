import { seeded } from './craft';

/** Five quick, thin squeaks, as if through a comb and paper. He talks faster than he flies. */
const NOTES = [
  { at: 0.02, seconds: 0.07, from: 760, to: 900 },
  { at: 0.12, seconds: 0.06, from: 920, to: 820 },
  { at: 0.2, seconds: 0.09, from: 800, to: 1010 },
  { at: 0.34, seconds: 0.06, from: 960, to: 880 },
  { at: 0.43, seconds: 0.13, from: 900, to: 680 },
];
const VOLUME = 0.045;

/** Wick's mumble. Samples from -1 to 1. */
export function wickMumble(rate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(rate * 0.62));
  const rand = seeded(307);
  for (const { at, seconds, from, to } of NOTES) {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const through = i / count;
      phase += ((from + (to - from) * through) / rate) * Math.PI * 2;
      const buzz = Math.sin(phase) + 0.45 * Math.sin(phase * 2 + 1) + 0.25 * Math.sin(phase * 3);
      // His wings never quite stop.
      const flutter = 0.7 + 0.3 * Math.sin((i / rate) * Math.PI * 2 * 42);
      samples[first + i] += (buzz + (rand() * 2 - 1) * 0.12) * flutter * Math.sin(through * Math.PI);
    }
  }
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * VOLUME) / loudness)));
}
