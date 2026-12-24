import type { AuntieName } from '../story/auntieLines';
import { sing, type Note } from './reginaldVoice';

/** Low and certain: every remark comes down at the end. */
const dot: Note[] = [
  { at: 0.02, seconds: 0.12, pitch: [330, 355], beak: [0.3, 0.7], push: 0.8 },
  { at: 0.18, seconds: 0.1, pitch: [350, 330], beak: [0.7, 0.4], push: 0.6 },
  { at: 0.34, seconds: 0.22, pitch: [370, 340, 255], beak: [0.5, 0.9, 0.2], push: 0.9 },
];
/** Thin, quick, and going up: everything might be something. */
const fern: Note[] = [
  { at: 0.02, seconds: 0.07, pitch: [560, 600], beak: [0.4, 0.8], push: 0.6 },
  { at: 0.12, seconds: 0.07, pitch: [580, 620], beak: [0.4, 0.8], push: 0.6 },
  { at: 0.22, seconds: 0.07, pitch: [600, 640], beak: [0.5, 0.9], push: 0.7 },
  { at: 0.35, seconds: 0.2, pitch: [610, 680, 790], beak: [0.5, 1, 0.8], push: 0.8 },
];
/** A long, soft coo that wanders off. */
const pearl: Note[] = [
  { at: 0.02, seconds: 0.26, pitch: [430, 480, 450], beak: [0.2, 0.6, 0.4], push: 0.6 },
  { at: 0.33, seconds: 0.36, pitch: [470, 440, 400, 415], beak: [0.5, 0.4, 0.2, 0.1], push: 0.55 },
];
/** All three at once, when somebody shakes the roost. */
const flutter: Note[] = [
  { at: 0.02, seconds: 0.09, pitch: [480, 640], beak: [0.4, 1], push: 0.9 },
  { at: 0.13, seconds: 0.09, pitch: [620, 780], beak: [0.5, 1], push: 0.9 },
  { at: 0.25, seconds: 0.12, pitch: [400, 520, 380], beak: [0.4, 1, 0.4], push: 0.9 },
  { at: 0.4, seconds: 0.16, pitch: [560, 520, 400], beak: [0.9, 0.7, 0.2], push: 0.6 },
];

export const auntieSounds: Record<AuntieName | 'flutter', { notes: Note[]; volume: number }> = {
  dot: { notes: dot, volume: 0.1 },
  fern: { notes: fern, volume: 0.075 },
  pearl: { notes: pearl, volume: 0.085 },
  flutter: { notes: flutter, volume: 0.1 },
};

/** The cluck behind a card: each of them always says it her own way. Samples from -1 to 1. */
export const auntieVoice = (name: keyof typeof auntieSounds) => (rate: number) => sing(auntieSounds[name], rate);
