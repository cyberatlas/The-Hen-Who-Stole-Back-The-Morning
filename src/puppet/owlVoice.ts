import { seeded } from './craft';

/** Two soft hoots and a long one, breathed across a bottle. */
const NOTES = [
  { at: 0.02, seconds: 0.16, hertz: 392 },
  { at: 0.25, seconds: 0.13, hertz: 392 },
  { at: 0.44, seconds: 0.5, hertz: 349 },
];
const VOLUME = 0.06;

/** The Owl's hoot. Samples from -1 to 1. */
export function owlHoot(rate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(rate * 1));
  const rand = seeded(509);
  for (const { at, seconds, hertz } of NOTES) {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    let phase = 0;
    let breath = 0;
    for (let i = 0; i < count; i++) {
      const through = i / count;
      // Each one sags a little at the end.
      phase += ((hertz * (1 - 0.06 * through ** 3)) / rate) * Math.PI * 2;
      breath += (rand() * 2 - 1 - breath) * 0.12;
      const shape = Math.min(1, through / 0.2) * Math.min(1, (1 - through) / 0.4);
      samples[first + i] += (Math.sin(phase) + 0.3 * Math.sin(phase * 2) + 0.1 * Math.sin(phase * 3) + breath * 0.5) * shape;
    }
  }
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * VOLUME) / loudness)));
}
