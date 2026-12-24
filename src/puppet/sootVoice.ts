import { seeded } from './craft';

/** Two short, low grumbles: a cat who can't be bothered to open his mouth. */
const NOTES = [
  { at: 0.02, seconds: 0.24, from: 215, to: 175 },
  { at: 0.34, seconds: 0.4, from: 190, to: 128 },
];
const VOLUME = 0.075;
/** Where his throat rings, in hertz: high enough for an iPad's small speakers. */
const RINGS = [[480, 130, 1], [1150, 220, 0.8], [2100, 380, 0.4]] as const;

/** Soot's mumble. Samples from -1 to 1. */
export function sootMumble(rate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(rate * 0.85));
  const rand = seeded(211);
  for (const { at, seconds, from, to } of NOTES) {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    let phase = 0;
    let rough = 0;
    for (let i = 0; i < count && first + i < samples.length; i++) {
      const through = i / count;
      const time = i / rate;
      rough += (rand() * 2 - 1 - rough) * 0.004;
      const pitch = (from + (to - from) * through) * (1 + 0.025 * Math.sin(time * 38) + rough);
      phase += (pitch / rate) * Math.PI * 2;
      let value = 0;
      for (let k = 1; k * pitch < 4200; k++) {
        const strength = RINGS.reduce((sum, [centre, width, gain]) => sum + gain / (1 + ((k * pitch - centre) / width) ** 2), 0.02);
        value += (Math.sin(phase * k + k * k) * strength) / k ** 0.4;
      }
      // The purr underneath.
      const purr = 0.72 + 0.28 * Math.sin(time * Math.PI * 2 * 26);
      const shape = Math.min(1, through / 0.12) * Math.min(1, (1 - through) / 0.35);
      samples[first + i] += value * purr * shape;
    }
  }
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * VOLUME) / loudness)));
}
