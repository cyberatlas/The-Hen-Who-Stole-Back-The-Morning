import { seeded } from './craft';

/** A sung or mumbled sound: how high it is as it goes along, and how hard he pushes. */
export interface Note {
  /** Seconds from the start of the sound. */
  at: number;
  seconds: number;
  /** Pitch at even steps through the note, in hertz. */
  pitch: number[];
  /** How wide the beak is at even steps through the note: 0 is "oo", 1 is "ah". */
  beak: number[];
  /** 0 to 1. */
  push: number;
}

/** Cock-a-doodle-doo. The last note is proud, then sags. */
const crow: Note[] = [
  { at: 0.02, seconds: 0.19, pitch: [395, 530, 505], beak: [0.3, 1, 0.7], push: 0.75 },
  { at: 0.24, seconds: 0.11, pitch: [505, 530], beak: [0.5, 0.8], push: 0.55 },
  { at: 0.37, seconds: 0.23, pitch: [530, 670, 650], beak: [0.4, 1, 0.8], push: 0.85 },
  { at: 0.62, seconds: 0.12, pitch: [600, 575], beak: [0.6, 0.6], push: 0.55 },
  { at: 0.76, seconds: 0.88, pitch: [590, 730, 720, 670, 550, 385], beak: [0.4, 1, 1, 0.8, 0.5, 0.1], push: 1 },
];

/** The same tune, higher and longer, until his voice cracks. */
const crowLouder: Note[] = [
  { at: 0.02, seconds: 0.21, pitch: [445, 610, 590], beak: [0.3, 1, 0.8], push: 0.85 },
  { at: 0.26, seconds: 0.12, pitch: [590, 625], beak: [0.6, 0.9], push: 0.7 },
  { at: 0.41, seconds: 0.25, pitch: [625, 790, 755], beak: [0.5, 1, 0.9], push: 0.95 },
  { at: 0.69, seconds: 0.14, pitch: [695, 670], beak: [0.7, 0.7], push: 0.7 },
  { at: 0.86, seconds: 1.06, pitch: [685, 865, 890, 880, 860], beak: [0.5, 1, 1, 1, 1], push: 1 },
  { at: 1.92, seconds: 0.1, pitch: [1260, 1345], beak: [1, 0.8], push: 0.6 },
  { at: 2.04, seconds: 0.46, pitch: [650, 550, 395, 275], beak: [0.8, 0.5, 0.2, 0], push: 0.55 },
];

/** "That's odd. It worked yesterday." in clucks. */
const mutter: Note[] = [
  { at: 0.15, seconds: 0.12, pitch: [275, 300], beak: [0.3, 0.8], push: 0.6 },
  { at: 0.34, seconds: 0.2, pitch: [325, 235], beak: [0.9, 0.3], push: 0.7 },
  { at: 1.1, seconds: 0.09, pitch: [260, 270], beak: [0.4, 0.6], push: 0.5 },
  { at: 1.24, seconds: 0.14, pitch: [300, 290], beak: [0.8, 0.5], push: 0.7 },
  { at: 1.46, seconds: 0.12, pitch: [290, 325], beak: [0.4, 0.9], push: 0.6 },
  { at: 1.62, seconds: 0.1, pitch: [290, 270], beak: [0.6, 0.4], push: 0.5 },
  { at: 1.76, seconds: 0.26, pitch: [260, 190], beak: [0.8, 0.1], push: 0.5 },
];

/** One cluck, to show that the sound is on. */
const cluck: Note[] = [
  { at: 0.02, seconds: 0.08, pitch: [395, 480], beak: [0.3, 0.8], push: 0.8 },
  { at: 0.15, seconds: 0.17, pitch: [565, 360], beak: [1, 0.3], push: 1 },
];

/** Volume is the average loudness, so a change of tone does not change how loud he is. */
export const reginaldSounds = {
  crow: { notes: crow, volume: 0.15 },
  crowLouder: { notes: crowLouder, volume: 0.32 },
  mutter: { notes: mutter, volume: 0.11 },
  cluck: { notes: cluck, volume: 0.14 },
} as const;
export type ReginaldSound = keyof typeof reginaldSounds;

/** The value part of the way through a list of even steps. */
function along(steps: number[], through: number): number {
  const place = Math.min(0.9999, Math.max(0, through)) * (steps.length - 1);
  const i = Math.floor(place);
  return steps[i] + (steps[i + 1] - steps[i]) * (place - i);
}

/**
 * Where his throat rings for "oo" and for "ah": hertz, width in hertz, strength.
 * The narrow rings from 1,500 up are a toy trumpet; the lowest gives him a chest.
 */
const RINGS: { oo: [number, number, number]; ah: [number, number, number] }[] = [
  { oo: [640, 180, 0.9], ah: [980, 240, 0.8] },
  { oo: [1250, 230, 0.7], ah: [1600, 290, 1.05] },
  { oo: [2400, 330, 0.5], ah: [2800, 380, 1.25] },
  { oo: [3600, 480, 0.25], ah: [4000, 520, 0.7] },
];
/** How quickly the overtones fade as they climb. */
const MELLOW = 0.35;
/** The funky part: how far the pitch swings, and how many times a second. */
const SWING = 0.028;
const SWINGS_PER_SECOND = 7;
/** A gargle at half the pitch, as in a real crow. */
const GARGLE = 0.12;
const AIR = 0.35;
/** How unsteady he is, from moment to moment. */
const ROUGH = 0.3;

/** The highest overtone worth making. Above this it only hisses. */
const TOP = 9000;
/** Samples between looking up the overtones again. */
const BLOCK = 32;
/** The coop's boards answer back: seconds late, and how loud. */
const ECHOES = [[0.013, 0.22], [0.021, 0.17], [0.034, 0.13], [0.053, 0.09], [0.079, 0.05]] as const;

/** How strongly his throat lets one overtone through with the beak this wide. */
function strength(hertz: number, beak: number): number {
  let sum = 0.03;
  for (const { oo, ah } of RINGS) {
    const [centre, width, gain] = oo.map((low, i) => low + (ah[i] - low) * beak);
    sum += gain / (1 + ((hertz - centre) / width) ** 2);
  }
  return sum;
}

/**
 * Reginald's voice, built overtone by overtone. A buzz that never changes is a
 * kazoo, so here the beak shapes every note and each overtone wavers by itself.
 * Returns samples from -1 to 1.
 */
export function voice(name: ReginaldSound, rate: number): Float32Array<ArrayBuffer> {
  return sing(reginaldSounds[name], rate);
}

/** Any bird of the coop: the same throat, with notes of its own. */
export function sing({ notes, volume }: { notes: Note[]; volume: number }, rate: number): Float32Array<ArrayBuffer> {
  const last = notes[notes.length - 1];
  const samples = new Float32Array(Math.ceil((last.at + last.seconds + 0.13) * rate));
  const rand = seeded(311);
  const most = Math.floor(TOP / 100);
  // Overtones that all start together make a buzz, so each starts somewhere else.
  const starts = Array.from({ length: most }, () => rand() * 2 * Math.PI);
  let peak = 0;
  let power = 0;
  let sounding = 0;
  for (const note of notes) {
    const start = Math.round(note.at * rate);
    const count = Math.round(note.seconds * rate);
    const wobble = new Float32Array(most).fill(1);
    let levels: number[] = [];
    let drift = 0;
    let phase = 0;
    let hertz = 0;
    let breath = 0;
    let gargle = 0;
    for (let i = 0; i < count; i++) {
      const time = i / rate;
      const through = i / count;
      if (i % BLOCK === 0) {
        drift = drift * 0.94 + (rand() - 0.5) * 0.02 * ROUGH;
        const swing = SWING * Math.sin((note.at + time) * 2 * Math.PI * SWINGS_PER_SECOND);
        hertz = along(note.pitch, through) * (1 + drift + swing);
        const beak = along(note.beak, through);
        gargle = GARGLE * (0.6 + 0.4 * Math.sin(time * 31)) * note.push;
        const next: number[] = [];
        for (let k = 0; (k + 1) * hertz < Math.min(TOP, rate * 0.45) && k < most; k++) {
          wobble[k] += (1 - wobble[k]) * 0.05 + (rand() - 0.5) * 0.3 * ROUGH;
          next.push((strength((k + 1) * hertz, beak) * wobble[k]) / (k + 1) ** MELLOW);
        }
        levels = next;
      }
      phase += hertz / rate;
      const turn = phase * 2 * Math.PI;
      let sound = 0;
      for (let k = 0; k < levels.length; k++) sound += levels[k] * Math.sin(turn * (k + 1) + starts[k]);
      // Breath rides on the voice, strongest as each syllable bursts out.
      const puff = 1 + 5 * Math.max(0, 1 - time / 0.02);
      const noise = rand() - 0.5;
      breath += (noise - breath) * 0.5;
      sound += (noise - breath) * AIR * puff;
      sound *= 1 - gargle * (0.5 + 0.5 * Math.sin(turn / 2));
      // Each syllable leaps out, then eases.
      const fade = Math.min(1, time / 0.012, (note.seconds - time) / 0.07) * (0.8 + 0.2 * Math.exp(-time / 0.12));
      samples[start + i] = sound * fade * note.push;
      sounding += 1;
    }
  }
  // Latest first, so an echo is never echoed again.
  for (let i = samples.length - 1; i >= 0; i--) {
    for (const [late, loud] of ECHOES) {
      const from = i - Math.round(late * rate);
      if (from >= 0) samples[i] += samples[from] * loud;
    }
  }
  const fadeOut = 0.03 * rate;
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= Math.min(1, (samples.length - 1 - i) / fadeOut);
    peak = Math.max(peak, Math.abs(samples[i]));
    power += samples[i] ** 2;
  }
  const gain = Math.min(volume / Math.sqrt(power / sounding), 0.95 / peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}
