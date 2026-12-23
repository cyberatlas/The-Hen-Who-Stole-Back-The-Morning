import { seeded } from './craft';

/** A sung or mumbled sound: how high it is as it goes along, and how hard he pushes. */
export interface Note {
  /** Seconds from the start of the sound. */
  at: number;
  seconds: number;
  /** Pitch at even steps through the note, in hertz. */
  pitch: number[];
  /** 0 to 1. */
  push: number;
}

/** Cock-a-doodle-doo. The last note is proud, then sags. */
const crow: Note[] = [
  { at: 0.02, seconds: 0.2, pitch: [430, 620, 600], push: 0.8 },
  { at: 0.25, seconds: 0.11, pitch: [600, 640], push: 0.6 },
  { at: 0.38, seconds: 0.2, pitch: [660, 800, 760], push: 0.85 },
  { at: 0.61, seconds: 0.13, pitch: [700, 660], push: 0.6 },
  { at: 0.77, seconds: 0.86, pitch: [700, 900, 890, 800, 620, 430], push: 1 },
];

/** The same tune, higher and longer, until his voice cracks. */
const crowLouder: Note[] = [
  { at: 0.02, seconds: 0.22, pitch: [500, 760, 740], push: 0.9 },
  { at: 0.27, seconds: 0.12, pitch: [740, 780], push: 0.75 },
  { at: 0.42, seconds: 0.23, pitch: [800, 990, 940], push: 0.95 },
  { at: 0.69, seconds: 0.14, pitch: [860, 820], push: 0.75 },
  { at: 0.87, seconds: 1.05, pitch: [860, 1120, 1130, 1120, 1090], push: 1 },
  { at: 1.92, seconds: 0.1, pitch: [1500, 1620], push: 0.7 },
  { at: 2.04, seconds: 0.46, pitch: [820, 700, 480, 330], push: 0.55 },
];

/** "That's odd. It worked yesterday." in clucks. */
const mutter: Note[] = [
  { at: 0.15, seconds: 0.12, pitch: [250, 270], push: 0.6 },
  { at: 0.34, seconds: 0.2, pitch: [290, 210], push: 0.7 },
  { at: 1.1, seconds: 0.09, pitch: [230, 240], push: 0.5 },
  { at: 1.24, seconds: 0.14, pitch: [270, 260], push: 0.7 },
  { at: 1.46, seconds: 0.12, pitch: [260, 290], push: 0.6 },
  { at: 1.62, seconds: 0.1, pitch: [260, 240], push: 0.5 },
  { at: 1.76, seconds: 0.26, pitch: [230, 170], push: 0.5 },
];

/** One cluck, to show that the sound is on. */
const cluck: Note[] = [
  { at: 0.02, seconds: 0.08, pitch: [430, 520], push: 0.8 },
  { at: 0.15, seconds: 0.17, pitch: [600, 380], push: 1 },
];

/** Volume is the average loudness, so every throat sounds as loud as the others. */
export const reginaldSounds = {
  crow: { notes: crow, volume: 0.17 },
  crowLouder: { notes: crowLouder, volume: 0.32 },
  mutter: { notes: mutter, volume: 0.11 },
  cluck: { notes: cluck, volume: 0.14 },
} as const;
export type ReginaldSound = keyof typeof reginaldSounds;

function pitchAt(pitch: number[], through: number): number {
  const place = Math.min(0.9999, Math.max(0, through)) * (pitch.length - 1);
  const i = Math.floor(place);
  return pitch[i] + (pitch[i + 1] - pitch[i]) * (place - i);
}

/** The same tune can be played on different things. */
export interface Throat {
  name: string;
  /** Multiplies every pitch. */
  pitch: number;
  /** Where the sound rings: hertz, width in hertz, strength. Bright is 2,000 to 5,000. */
  rings: [hertz: number, width: number, strength: number][];
  /** How much of the plain buzz comes through between the rings. */
  buzz: number;
  /** A gargle at half the pitch, as in a real crow. */
  gargle: number;
  /** Air, and paper rattling against the comb. */
  air: number;
  rattle: number;
  /** How hard it is pushed, which adds an edge. */
  drive: number;
  /** How far the pitch wavers. */
  waver: number;
}

/** To choose from in the preview. The first is the one the game uses. */
export const throats: Throat[] = [
  {
    name: 'barnyard', pitch: 1, rings: [[1900, 520, 1], [3100, 700, 0.95], [4500, 1100, 0.5]],
    buzz: 0.07, gargle: 0.34, air: 0.1, rattle: 0.06, drive: 1.7, waver: 0.012,
  },
  {
    name: 'comb and paper', pitch: 1.05, rings: [[2600, 1500, 1], [5000, 1700, 0.45]],
    buzz: 0.16, gargle: 0.08, air: 0.04, rattle: 0.3, drive: 2.2, waver: 0.008,
  },
  {
    name: 'tin trumpet', pitch: 1.22, rings: [[1500, 300, 0.9], [2700, 380, 1], [3900, 500, 0.6]],
    buzz: 0.05, gargle: 0, air: 0.03, rattle: 0.02, drive: 1.3, waver: 0.028,
  },
];

/** The highest overtone worth making. Above this it only hisses. */
const TOP = 9000;
/** Samples between looking up the overtones again. */
const BLOCK = 32;

/** How strongly a throat lets one overtone through. `open` slides the rings up as the beak opens. */
function strength(throat: Throat, hertz: number, open: number): number {
  let sum = throat.buzz;
  for (const [centre, width, gain] of throat.rings) sum += gain / (1 + ((hertz - centre * open) / width) ** 2);
  return sum;
}

/**
 * Reginald's voice: a buzzing note, built overtone by overtone so that most of it
 * is bright enough for a small speaker. Returns samples from -1 to 1.
 */
export function voice(name: ReginaldSound, rate: number, throat = throats[0]): Float32Array<ArrayBuffer> {
  const { notes, volume } = reginaldSounds[name];
  const last = notes[notes.length - 1];
  const samples = new Float32Array(Math.ceil((last.at + last.seconds + 0.12) * rate));
  const rand = seeded(311);
  let peak = 0;
  let power = 0;
  let sounding = 0;
  for (const note of notes) {
    const start = Math.round(note.at * rate);
    const count = Math.round(note.seconds * rate);
    let phase = 0;
    let air = 0;
    let overtones: number[] = [];
    let hertz = 0;
    for (let i = 0; i < count; i++) {
      const time = i / rate;
      const through = i / count;
      if (i % BLOCK === 0) {
        const waver = 1 + throat.waver * Math.sin((note.at + time) * 2 * Math.PI * 7) + (rand() - 0.5) * 0.012;
        hertz = pitchAt(note.pitch, through) * throat.pitch * waver;
        // The beak snaps open at the start of each syllable and closes at the end: "wah", not "mmm".
        const open = 0.72 + 0.32 * Math.min(1, time / 0.045) * Math.min(1, (note.seconds - time) / 0.09);
        const most = Math.floor(Math.min(TOP, rate * 0.45) / hertz);
        overtones = Array.from({ length: most }, (_, k) => strength(throat, (k + 1) * hertz, open) / (k + 1) ** 0.25);
      }
      phase += hertz / rate;
      const turn = phase * 2 * Math.PI;
      let sound = 0;
      for (let k = 0; k < overtones.length; k++) sound += overtones[k] * Math.sin(turn * (k + 1));
      sound *= 1 - throat.gargle * (0.5 + 0.5 * Math.sin(turn / 2));
      const noise = rand() - 0.5;
      // Only the change in the noise is kept, so it is a crisp hiss with no rumble.
      const hiss = noise - air;
      air = noise;
      // The paper rattles only while the note pushes it one way. A puff of air starts each syllable.
      const puff = Math.max(0, 1 - time / 0.014) * 0.9;
      sound += hiss * (throat.air + puff + (phase % 1 > 0.5 ? throat.rattle : 0)) * 2;
      const fade = Math.min(1, time / 0.006, (note.seconds - time) / 0.04);
      const pushed = Math.tanh(sound * throat.drive * 0.5) * fade * note.push;
      samples[start + i] = pushed;
      peak = Math.max(peak, Math.abs(pushed));
      power += pushed * pushed;
      sounding += 1;
    }
  }
  const gain = Math.min(volume / Math.sqrt(power / sounding), 0.95 / peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}
