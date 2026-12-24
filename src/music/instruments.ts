import type { Random } from '../core/random';

/** A stretch of music whose end runs on into its start, so it can repeat without a seam. */
export type Loop = Float32Array<ArrayBuffer>;

export interface StringSound {
  /** Seconds for an open string to die away. */
  ring: number;
  /** 0 to 1: how much of the finger's scrape is in the pluck. */
  scrape: number;
  /** 0 to 0.5: how quickly the edge goes while the string rings. */
  dull: number;
  /** Seconds for a finger to stop it. */
  stop: number;
}

/** Lets a sound go at the end of its note, not at once. */
const released = (time: number, seconds: number, stop: number) => (time < seconds ? 1 : Math.exp(-(time - seconds) / stop));

/** Centres a shape on zero, with an average size of one. */
function level(shape: Float32Array): void {
  const middle = shape.reduce((sum, value) => sum + value, 0) / shape.length;
  const size = Math.sqrt(shape.reduce((sum, value) => sum + (value - middle) ** 2, 0) / shape.length);
  for (let i = 0; i < shape.length; i++) shape[i] = (shape[i] - middle) / size;
}

/** A plucked string: its shape goes round and round, losing its edges on the way. */
export function pluck(out: Loop, rate: number, at: number, hertz: number, seconds: number, loud: number, sound: StringSound, rand: Random): void {
  const period = rate / hertz;
  // The softening filter and the fine tuning each delay the string a little.
  const whole = Math.floor(period - sound.dull - 0.1);
  const rest = period - sound.dull - whole;
  const tune = (1 - rest) / (1 + rest);
  const keep = 10 ** ((-3 * period) / (rate * sound.ring));

  // Let go a fifth of the way along, what reaches the wood is a short push and a long, gentle pull. Plus a little scrape.
  const pick = whole / 5;
  const string = new Float32Array(whole);
  const scrape = new Float32Array(whole);
  let soft = 0;
  for (let i = 0; i < whole; i++) {
    string[i] = i < pick ? 1 : 0;
    scrape[i] = soft += (rand() * 2 - 1 - soft) * 0.6;
  }
  level(string);
  level(scrape);
  for (let i = 0; i < whole; i++) string[i] = string[i] * (1 - sound.scrape) + scrape[i] * sound.scrape;

  const start = Math.round(at * rate);
  const count = Math.min(out.length, Math.round((seconds + sound.stop * 6) * rate));
  let place = 0;
  let last = 0;
  let tunedIn = 0;
  let tunedOut = 0;
  for (let i = 0; i < count; i++) {
    const value = string[place];
    const softer = ((1 - sound.dull) * value + sound.dull * last) * keep;
    last = value;
    tunedOut = tune * (softer - tunedOut) + tunedIn;
    tunedIn = softer;
    string[place] = tunedOut;
    place = place + 1 === whole ? 0 : place + 1;
    const time = i / rate;
    const swell = Math.min(1, time / 0.0015) * Math.min(1, (count - i) / 200);
    out[(start + i) % out.length] += value * loud * swell * released(time, seconds, sound.stop);
  }
}

/**
 * One steel tooth of a music box. The first overtones of a bar held at one end
 * are far from the note and gone at once: they are the "tink".
 */
const TOOTH = [
  { ratio: 1, loud: 1, fade: 0.75 },
  { ratio: 2.005, loud: 0.28, fade: 0.4 },
  { ratio: 3.01, loud: 0.12, fade: 0.25 },
  { ratio: 6.27, loud: 0.42, fade: 0.1 },
] as const;
const TOOTH_STOP = 0.32;

export function tine(out: Loop, rate: number, at: number, hertz: number, seconds: number, loud: number): void {
  const start = Math.round(at * rate);
  const count = Math.min(out.length, Math.round((seconds + TOOTH_STOP * 5) * rate));
  for (const part of TOOTH) {
    const turn = (2 * Math.PI * hertz * part.ratio) / rate;
    if (turn > Math.PI * 0.9) continue;
    // Each sample of a sine follows from the two before it, which is much faster than asking for every one.
    const next = 2 * Math.cos(turn);
    let before = -Math.sin(turn);
    let now = 0;
    const fade = Math.exp(-1 / (part.fade * rate));
    let strength = part.loud * loud;
    for (let i = 0; i < count; i++) {
      const time = i / rate;
      const edges = Math.min(1, time / 0.002) * Math.min(1, (count - i) / 200);
      out[(start + i) % out.length] += now * strength * edges * released(time, seconds, TOOTH_STOP);
      const after = next * now - before;
      before = now;
      now = after;
      strength *= fade;
    }
  }
}

/** The wooden box behind the strings: it hums along at a few pitches of its own. */
export function woodenBody(loop: Loop, rate: number, hums: readonly { hertz: number; width: number; loud: number }[]): void {
  const dry = loop.slice();
  for (const { hertz, width, loud } of hums) {
    const shrink = Math.exp((-Math.PI * width) / rate);
    const back = 2 * shrink * Math.cos((2 * Math.PI * hertz) / rate);
    const gain = (1 - shrink * shrink) * loud;
    let one = 0;
    let two = 0;
    let three = 0;
    let four = 0;
    // Start a little before the beginning, so the hum is already there at the seam.
    const early = Math.min(dry.length, Math.round(rate * 0.2));
    for (let i = -early; i < dry.length; i++) {
      const value = dry[i < 0 ? i + dry.length : i];
      const hum = gain * (value - two) + back * three - shrink * shrink * four;
      two = one;
      one = value;
      four = three;
      three = hum;
      if (i >= 0) loop[i] += hum;
    }
  }
}
