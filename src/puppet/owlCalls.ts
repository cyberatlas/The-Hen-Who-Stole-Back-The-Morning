import { seeded } from './craft';

/** One breath across the top of a bottle. */
interface Note {
  /** Seconds from the start of the sound. */
  at: number;
  seconds: number;
  /** Pitch at even steps through the note, in hertz. */
  pitch: number[];
  /** 0 to 1. */
  push: number;
  /** How much is breath and how little is note, from 0 to 1. */
  air?: number;
}

/**
 * The Owl speaks in hoots, with the manners of a very good butler: unhurried, falling at
 * the end, and never loud. It has no sound for its wings, and that is the frightening part.
 */
const calls = {
  /** Far away, in the dark. */
  hoot: { volume: 0.06, notes: [
    { at: 0.02, seconds: 0.17, pitch: [370, 392, 385], push: 0.7 },
    { at: 0.26, seconds: 0.13, pitch: [385, 392], push: 0.6 },
    { at: 0.46, seconds: 0.62, pitch: [330, 352, 349, 340, 318], push: 1 },
  ] },
  /** "Good evening, little light." */
  hello: { volume: 0.07, notes: [
    { at: 0.02, seconds: 0.13, pitch: [330, 350], push: 0.7 },
    { at: 0.18, seconds: 0.24, pitch: [440, 392, 370], push: 1 },
    { at: 0.44, seconds: 0.1, pitch: [350, 340], push: 0.6 },
    { at: 0.72, seconds: 0.09, pitch: [370, 392], push: 0.7 },
    { at: 0.83, seconds: 0.08, pitch: [392, 370], push: 0.6 },
    { at: 0.94, seconds: 0.36, pitch: [415, 370, 330, 311], push: 0.9 },
  ] },
  /** "One moment." Going up, because it is not sure. */
  ask: { volume: 0.065, notes: [
    { at: 0.02, seconds: 0.18, pitch: [330, 340], push: 0.8 },
    { at: 0.28, seconds: 0.34, pitch: [349, 370, 440, 494], push: 0.9 },
  ] },
  /** "I do beg your pardon." */
  sorry: { volume: 0.065, notes: [
    { at: 0.02, seconds: 0.1, pitch: [370, 392], push: 0.6 },
    { at: 0.15, seconds: 0.3, pitch: [466, 440, 392], push: 1 },
    { at: 0.5, seconds: 0.09, pitch: [350, 350], push: 0.6 },
    { at: 0.62, seconds: 0.5, pitch: [370, 349, 311, 277], push: 0.8, air: 0.35 },
  ] },
  /** A threat that turns into a yawn. */
  doze: { volume: 0.06, notes: [
    { at: 0.02, seconds: 0.12, pitch: [349, 370], push: 0.8 },
    { at: 0.2, seconds: 0.16, pitch: [392, 370], push: 0.8 },
    { at: 0.45, seconds: 1.0, pitch: [349, 440, 494, 440, 330, 262], push: 0.9, air: 0.5 },
  ] },
  /** In through the beak, out in a small whistle. One breath of sleep. */
  snore: { volume: 0.035, notes: [
    { at: 0.05, seconds: 1.0, pitch: [262, 277, 294], push: 0.5, air: 0.85 },
    { at: 1.55, seconds: 1.1, pitch: [587, 523, 494, 440], push: 0.6, air: 0.45 },
  ] },
  /** "Good gracious." */
  startled: { volume: 0.075, notes: [
    { at: 0.01, seconds: 0.2, pitch: [330, 587, 659], push: 1 },
    { at: 0.27, seconds: 0.12, pitch: [494, 440], push: 0.7 },
    { at: 0.42, seconds: 0.3, pitch: [440, 392, 349], push: 0.8 },
  ] },
} satisfies Record<string, { volume: number; notes: Note[] }>;

export type OwlCall = keyof typeof calls;
export const owlCallNames = Object.keys(calls) as OwlCall[];

/** The value part of the way through a list of even steps. */
function along(steps: number[], through: number): number {
  const place = Math.min(0.9999, Math.max(0, through)) * (steps.length - 1);
  const i = Math.floor(place);
  return steps[i] + (steps[i + 1] - steps[i]) * (place - i);
}

/** Samples from -1 to 1. */
export function owlCall(name: OwlCall, rate: number): Float32Array<ArrayBuffer> {
  const { notes, volume }: { notes: Note[]; volume: number } = calls[name];
  const last = notes[notes.length - 1];
  const samples = new Float32Array(Math.round(rate * (last.at + last.seconds + 0.08)));
  const rand = seeded(509);
  for (const { at, seconds, pitch, push, air = 0.18 } of notes) {
    const [first, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    const [rise, fall] = [Math.min(0.05, seconds / 3), Math.min(0.14, seconds / 2)];
    let phase = 0;
    let [low, breath] = [0, 0];
    for (let i = 0; i < count && first + i < samples.length; i++) {
      const time = i / rate;
      const hertz = along(pitch, i / count) * (1 + 0.006 * Math.sin(time * 34));
      phase += (hertz / rate) * Math.PI * 2;
      // Breath without its rumble or its hiss: about what a bottle lets through.
      low += (rand() * 2 - 1 - low) * 0.2;
      breath += (low - breath) * 0.04;
      // The overtones are for an iPad's small speakers, which lose the lowest note.
      const note = Math.sin(phase) + 0.34 * Math.sin(phase * 2 + 0.4) + 0.16 * Math.sin(phase * 3) + 0.05 * Math.sin(phase * 5);
      const shape = Math.sin((Math.min(1, time / rise) * Math.PI) / 2) * Math.sin((Math.min(1, (seconds - time) / fall) * Math.PI) / 2);
      samples[first + i] += (note * (1 - air) + (low - breath) * air * 4) * shape * push;
    }
  }
  const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  return samples.map((value) => Math.max(-1, Math.min(1, (value * volume) / loudness)));
}
