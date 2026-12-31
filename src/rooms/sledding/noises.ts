import type { Sound } from '../../core/sound';
import { seeded } from '../../core/random';
import type { Recipe } from '../../footsteps/styles';
import { loudness, tapOut } from '../../footsteps/voice';
import { tine } from '../../music/instruments';
import { hertz } from '../../music/score';

type Make = (rate: number) => Float32Array<ArrayBuffer>;

/** One tooth of the music box for each thing on the tower, climbing. */
const CLIMB = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6'];
export const notes: Make[] = CLIMB.map((name) => (rate) => {
  const samples = new Float32Array(Math.round(1.3 * rate));
  tine(samples, rate, 0.004, hertz(name), 0.5, 1);
  const gain = 0.05 / loudness(samples, rate);
  return samples.map((value) => value * gain);
});

/** A hen and a grain scoop go into two cubic metres of cotton. */
const whump: Recipe = {
  stray: 0.03,
  layers: [
    { kind: 'knock', at: 0, soft: 9, notes: [[147, 0.3, 1], [294, 0.16, 0.5]] },
    { kind: 'brush', at: 0, seconds: 0.5, band: [300, 1500], strength: 1, swell: 0.12 },
    { kind: 'crumbs', at: 0.05, seconds: 0.5, count: 90, band: [500, 2400], strength: 0.8 },
    { kind: 'knock', at: 0.3, soft: 1.5, notes: [[440, 0.3, 0.3], [1210, 0.2, 0.2]] },
  ],
};
export const whumped: Make = (rate) => tapOut(whump, 8101, 0, rate, 0.13, 0.01);
/** Something runs into wood. */
const thunk: Recipe = {
  stray: 0.03,
  layers: [
    { kind: 'knock', at: 0, soft: 1.5, notes: [[220, 0.2, 1], [523, 0.12, 0.6], [1370, 0.06, 0.3]] },
    { kind: 'knock', at: 0.06, soft: 1, notes: [[440, 0.5, 0.35], [1210, 0.3, 0.25]] },
    { kind: 'crumbs', at: 0.02, seconds: 0.25, count: 40, band: [600, 2600], strength: 0.6 },
  ],
};
export const thunked: Make = (rate) => tapOut(thunk, 8209, 0, rate, 0.1, 0.01);

/** As loud as the snow gets under the scoop. */
const LOUD = 0.075;

/** Tin on snow: a hiss that follows her speed, scrapes in a bend, and stops in the air. */
export class Hiss {
  private air: { context: AudioContext; volume: GainNode; tone: BiquadFilterNode } | null = null;

  constructor(private readonly sound: Pick<Sound, 'live'>) {}

  /** `speed` and `scrape` from 0 to 1. */
  update(speed: number, scrape: number): void {
    const { live } = this.sound;
    if (!live) return;
    if (this.air?.context !== live) this.air = this.open(live);
    const { volume, tone } = this.air;
    volume.gain.setTargetAtTime(LOUD * speed * (0.65 + 0.6 * scrape), live.currentTime, 0.035);
    tone.frequency.setTargetAtTime(480 + 1100 * speed + 900 * scrape, live.currentTime, 0.06);
  }

  private open(context: AudioContext): NonNullable<Hiss['air']> {
    const length = context.sampleRate * 3;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    const rand = seeded(1531);
    for (let i = 0; i < length; i++) samples[i] = rand() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const tone = context.createBiquadFilter();
    tone.type = 'bandpass';
    tone.Q.value = 0.8;
    const volume = context.createGain();
    volume.gain.value = 0;
    source.connect(tone).connect(volume).connect(context.destination);
    source.start();
    return { context, volume, tone };
  }
}
