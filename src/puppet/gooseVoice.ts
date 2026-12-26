import { seeded } from './craft';

/** Two notes, the second one higher: a goose who has seen somebody without a form. */
const NOTES = [
  { at: 0.02, seconds: 0.26, from: 330, to: 292 },
  { at: 0.33, seconds: 0.46, from: 440, to: 372 },
];
const VOLUME = 0.06;
/** Where the honk rings, in hertz: how wide and how strong. */
const RINGS = [[900, 260, 1], [1750, 380, 0.75], [2900, 520, 0.35]] as const;

/** A honk from over the ice, with a little of it coming back. Samples from -1 to 1. */
export function gooseHonk(rate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(rate * 1.35));
  const rand = seeded(907);
  for (const { at, seconds, from, to } of NOTES) {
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
      samples[first + i] += value * shape * (1 + rough * 0.6);
    }
  }
  const back = Math.round(rate * 0.27);
  for (let i = samples.length - 1; i >= back; i--) samples[i] += samples[i - back] * 0.22;
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * VOLUME) / loudness)));
}
