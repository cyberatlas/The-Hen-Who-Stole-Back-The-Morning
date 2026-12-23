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

export const reginaldSounds = {
  crow: { notes: crow, volume: 0.3 },
  crowLouder: { notes: crowLouder, volume: 0.62 },
  mutter: { notes: mutter, volume: 0.2 },
} as const;
export type ReginaldSound = keyof typeof reginaldSounds;

function pitchAt(pitch: number[], through: number): number {
  const place = Math.min(0.9999, Math.max(0, through)) * (pitch.length - 1);
  const i = Math.floor(place);
  return pitch[i] + (pitch[i + 1] - pitch[i]) * (place - i);
}

/** A filter that rings at one pitch, like the hollow of a throat. */
function resonance(hertz: number, width: number, rate: number): (input: number) => number {
  const r = Math.exp((-Math.PI * width) / rate);
  const a = 2 * r * Math.cos((2 * Math.PI * hertz) / rate);
  const b = -r * r;
  const gain = 1 - r;
  let y1 = 0;
  let y2 = 0;
  return (input) => {
    const y = gain * input + a * y1 + b * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/**
 * A rooster played on a comb and tissue paper: a buzzing note through a small
 * throat, with the paper rattling along. Returns samples from -1 to 1.
 */
export function voice(name: ReginaldSound, rate: number): Float32Array<ArrayBuffer> {
  const { notes, volume } = reginaldSounds[name];
  const last = notes[notes.length - 1];
  const samples = new Float32Array(Math.ceil((last.at + last.seconds + 0.12) * rate));
  const rand = seeded(311);
  const throat = [resonance(1150, 260, rate), resonance(2300, 420, rate), resonance(3400, 700, rate)];
  let phase = 0;
  let paperNoise = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const time = i / rate;
    const note = notes.find(({ at, seconds }) => time >= at && time < at + seconds);
    let buzz = 0;
    if (note) {
      const through = (time - note.at) / note.seconds;
      const waver = 1 + 0.012 * Math.sin(time * 2 * Math.PI * 27) + (rand() - 0.5) * 0.02;
      phase = (phase + (pitchAt(note.pitch, through) * waver) / rate) % 1;
      const fade = Math.min(1, (time - note.at) / 0.018, (note.at + note.seconds - time) / 0.05);
      paperNoise = paperNoise * 0.6 + (rand() - 0.5) * 0.8;
      // The paper only rattles while the note pushes it one way.
      const reed = phase * 2 - 1 + (phase > 0.5 ? paperNoise * 0.7 : 0);
      buzz = reed * fade * note.push;
    }
    const sound = throat[0](buzz) * 1.5 + throat[1](buzz) * 1.1 + throat[2](buzz) * 0.6 + buzz * 0.05;
    samples[i] = sound;
    peak = Math.max(peak, Math.abs(sound));
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= volume / peak;
  return samples;
}
