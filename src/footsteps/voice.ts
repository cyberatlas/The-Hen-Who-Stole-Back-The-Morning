import { seeded, type Random } from '../core/random';
import { surfaces, type Brush, type Crumbs, type Knock, type Layer, type Recipe, type Style, type Surface } from './styles';

/** Different recordings of one step, so walking never sounds like a machine. */
export const TAKES = 8;
/** How loud a step is, next to about 0.15 to 0.3 for Reginald’s crow. Well under the music, by the player’s ear. */
const VOLUME = 0.0375;
/** How much louder or quieter one take may be than another. */
const UNEVEN = 0.16;
/** How much louder a landing is than a step. */
const FIRMER = 1.5;
/** Hertz. An iPad's speaker gives little below this, so it does not count towards loudness. */
const HEARD_FROM = 350;

/** One footstep: samples from -1 to 1. The same take always comes out the same. */
export function footstep(style: Style, surface: Surface, take: number, rate: number): Float32Array<ArrayBuffer> {
  return tapOut(style.steps[surface], 1009 + (style.id.charCodeAt(1) * 64 + surfaces.indexOf(surface) * 8 + take) * 7919, take, rate, VOLUME);
}

/** Makes one take of any small handmade sound. `volume` is how loud its loudest moment is, and nothing in it comes early or late by more than `late` seconds. */
export function tapOut(recipe: Recipe, seed: number, take: number, rate: number, volume: number, late = Infinity): Float32Array<ArrayBuffer> {
  // Neighbouring seeds start alike, so spread them and throw the first numbers away.
  const rand = seeded(seed);
  for (let i = 0; i < 4; i++) rand();

  const samples = new Float32Array(Math.ceil((Math.max(...recipe.layers.map(endOf)) * 1.25 + 0.03) * rate));
  const pitch = pitchOf(recipe, take, rand);
  for (const layer of recipe.layers) {
    // The first touch is the step itself, so only what follows may come early or late.
    const at = layer.at + (rand() - 0.5) * Math.min(layer.at * 0.5, late * 2);
    const strength = 0.75 + rand() * 0.5;
    if (layer.kind === 'knock') knock(samples, layer, at, strength, pitch, rate, recipe.tune ? 0.002 : 0.03, rand);
    else if (layer.kind === 'brush') brush(samples, layer, at, strength, pitch, rate, rand);
    else crumbs(samples, layer, at, strength, pitch, rate, rand);
  }

  const fade = 0.012 * rate;
  for (let i = 0; i < samples.length; i++) samples[i] *= Math.min(1, (samples.length - 1 - i) / fade);
  const wanted = volume * (1 + (rand() - 0.5) * 2 * UNEVEN);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const gain = Math.min(wanted / loudness(samples, rate), 0.7 / peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}

/** Both feet coming down after a hop: a little apart, and deeper and firmer than a step. */
export function landing(style: Style, surface: Surface, take: number, rate: number): Float32Array<ArrayBuffer> {
  // Made for a faster tape and played on a slower one. Five half steps down stays in the farm's scale.
  const feet = [0, 3].map((other) => footstep(style, surface, (take + other) % TAKES, Math.round(rate * 2 ** (5 / 12))));
  const apart = Math.round(0.035 * rate);
  const samples = new Float32Array(Math.max(feet[0].length, feet[1].length + apart));
  feet[0].forEach((sample, i) => (samples[i] += sample));
  feet[1].forEach((sample, i) => (samples[i + apart] += sample * 0.7));
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const gain = Math.min((VOLUME * FIRMER) / loudness(samples, rate), 0.7 / peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}

function endOf(layer: Layer): number {
  // A knock is a thousandth of its strength when its time is up.
  return layer.at + (layer.kind === 'knock' ? Math.max(...layer.notes.map(([, seconds]) => seconds)) : layer.seconds);
}

function pitchOf({ stray, tune }: Recipe, take: number, rand: Random): number {
  const drift = 1 + (rand() - 0.5) * 2 * stray;
  // Steps of three through the scale, so the takes wander instead of climbing.
  return tune ? drift * 2 ** (tune[(take * 3) % tune.length] / 12) : drift;
}

function knock(out: Float32Array, { notes, soft }: Knock, at: number, strength: number, pitch: number, rate: number, loose: number, rand: Random): void {
  const start = Math.round(at * rate);
  const rise = (soft / 1000) * rate;
  for (const [hertz, seconds, loud] of notes) {
    const turn = (2 * Math.PI * hertz * pitch * (1 + (rand() - 0.5) * 2 * loose)) / rate;
    const lasts = seconds * (0.85 + rand() * 0.3) * rate;
    const level = loud * strength * (0.8 + rand() * 0.4);
    for (let i = 0; i < lasts * 1.2 && start + i < out.length; i++) {
      const landing = i < rise ? 0.5 - 0.5 * Math.cos((Math.PI * i) / rise) : 1;
      out[start + i] += Math.sin(turn * i) * level * landing * Math.exp((-6.9 * i) / lasts);
    }
  }
}

function brush(out: Float32Array, { seconds, band, strength: loud, swell }: Brush, at: number, strength: number, pitch: number, rate: number, rand: Random): void {
  const start = Math.round(at * rate);
  const count = Math.round(seconds * (0.85 + rand() * 0.3) * rate);
  // Twice through, or too much hiss gets past.
  const [first, second] = [0, 1].map(() => between(band[0] * pitch, band[1] * pitch, rate));
  const top = Math.max(0.05, swell * (0.7 + rand() * 0.6));
  for (let i = 0; i < count && start + i < out.length; i++) {
    const through = i / count;
    const shape = through < top ? through / top : ((1 - through) / (1 - top)) ** 2;
    out[start + i] += second(first(rand() * 2 - 1)) * loud * strength * shape;
  }
}

function crumbs(out: Float32Array, { seconds, count, band, strength: loud }: Crumbs, at: number, strength: number, pitch: number, rate: number, rand: Random): void {
  const many = Math.round(count * (0.8 + rand() * 0.4));
  for (let n = 0; n < many; n++) {
    // Most of them give way at once, and a few straggle.
    const when = rand() ** 1.6;
    const start = Math.round((at + when * seconds) * rate);
    const hertz = band[0] * (band[1] / band[0]) ** rand() * pitch;
    const turn = (2 * Math.PI * hertz) / rate;
    const lasts = (0.0015 + rand() * 0.005) * rate;
    const level = loud * strength * (0.15 + 0.85 * rand() ** 2) * (1 - when * 0.6);
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < lasts && start + i < out.length; i++) {
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / lasts);
      out[start + i] += (Math.sin(phase + turn * i) * 0.8 + (rand() - 0.5) * 0.3) * window * level;
    }
  }
}

/** Lets through what lies between two pitches, in hertz. */
function between(low: number, high: number, rate: number): (sample: number) => number {
  const middle = Math.sqrt(low * high);
  const g = Math.tan((Math.PI * Math.min(middle, rate * 0.45)) / rate);
  const k = (high - low) / middle;
  const a = 1 / (1 + g * (g + k));
  let first = 0;
  let second = 0;
  return (sample) => {
    const v3 = sample - second;
    const v1 = a * first + g * a * v3;
    const v2 = second + g * v1;
    first = 2 * v1 - first;
    second = 2 * v2 - second;
    return v1 * k;
  };
}

/** The loudest twentieth of a second of a sound, as an iPad would play it. */
export function loudness(samples: Float32Array, rate: number): number {
  const window = Math.round(rate / 20);
  const keep = 1 / (1 + (2 * Math.PI * HEARD_FROM) / rate);
  const heard = new Float32Array(samples.length);
  let last = 0;
  let out = 0;
  let sum = 0;
  let most = 0;
  for (let i = 0; i < samples.length; i++) {
    out = keep * (out + samples[i] - last);
    last = samples[i];
    heard[i] = out * out;
    sum += heard[i] - (i >= window ? heard[i - window] : 0);
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / window);
}
