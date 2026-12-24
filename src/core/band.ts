import { level, playsAt } from '../music/arrange';
import type { Order, Recording } from '../music/worker';
import type { Player, Tune } from '../music/tunes';
import { seeded } from './random';
import type { Sound } from './sound';

const RATE = 44100;
/** Where each player sits, from -1 at the left to 1 at the right. */
const SEATS: Record<Player, number> = { bass: 0, strings: -0.35, box: 0.35, sack: 0, scoop: 0.15, broom: -0.2 };
/** How much of the coop's boards you hear around them. */
const ROOM = 0.22;
/** How quickly they hush for someone, come back, and make way for another tune, in seconds. */
const HUSH = 0.2;
const RETURN = 0.3;
const FAREWELL = 0.35;
/** Players start this much before their section does, so nobody misses their first note. */
const EARLY = 0.06;

interface Seated {
  player: Player;
  volume: GainNode;
  source: AudioBufferSourceNode;
  /** How loud they were last asked to be. */
  asked: number;
}

interface Stage {
  context: AudioContext;
  tune: Tune;
  start: number;
  volume: GainNode;
  players: Seated[];
}

/** The music. It has its own way out, so it and the sound effects never cut each other off. */
export class Band {
  private readonly maker = new Worker(new URL('../music/worker.ts', import.meta.url), { type: 'module' });
  private readonly learned = new Map<string, { player: Player; buffer: AudioBuffer }[]>();
  private readonly learning = new Set<string>();
  private wanted: Tune | null = null;
  private stage: Stage | null = null;
  private open = false;

  constructor(private readonly sound: Pick<Sound, 'live'>) {
    this.maker.addEventListener('message', ({ data: { name, rate, lines } }: MessageEvent<Recording>) => {
      // Forgotten again while it was being made.
      if (!this.learning.delete(name)) return;
      this.learned.set(name, lines.map(({ player, samples }) => {
        const buffer = new AudioBuffer({ length: samples.length, sampleRate: rate });
        buffer.copyToChannel(samples, 0);
        return { player, buffer };
      }));
    });
  }

  /** Learns these tunes ahead of time, in this order, and forgets all others: each takes about 25 MB. */
  learn(tunes: Tune[]): void {
    const names = tunes.map(({ name }) => name);
    for (const known of [...this.learned.keys(), ...this.learning]) {
      if (names.includes(known)) continue;
      this.learned.delete(known);
      this.learning.delete(known);
    }
    for (const tune of tunes) {
      if (this.learned.has(tune.name) || this.learning.has(tune.name)) continue;
      this.learning.add(tune.name);
      this.maker.postMessage({ tune, rate: RATE } satisfies Order);
    }
  }

  /** Changes the tune, or stops with null. It starts from the top, once it is learned and nobody is performing. */
  play(tune: Tune | null): void {
    this.wanted = tune;
  }

  /** The tune to be played, or null while it is still being learned. */
  get ready(): string | null {
    return this.wanted && this.learned.has(this.wanted.name) ? this.wanted.name : null;
  }

  get playing(): boolean {
    return this.stage !== null && this.open;
  }

  /** `hush` while someone performs. Warmth goes from 0, frozen, to 1. */
  update(hush: boolean, warmth: number): void {
    const { live } = this.sound;
    if (!live) return;
    // A new way out: the old one took everything on it along.
    if (this.stage && this.stage.context !== live) this.stage = null;
    if (this.stage && this.stage.tune !== this.wanted && (!this.wanted || this.ready)) this.leave(this.stage);
    const lines = this.wanted && this.learned.get(this.wanted.name);
    if (!this.stage) {
      if (hush || !this.wanted || !lines) return;
      this.stage = this.sitDown(live, this.wanted, lines, warmth);
      this.open = true;
    }
    this.mix(this.stage, warmth);
    if (this.open !== hush) return;
    this.open = !hush;
    this.stage.volume.gain.setTargetAtTime(hush ? 0 : 1, live.currentTime, hush ? HUSH : RETURN);
  }

  /** Lets players in and out, as the tune and the warmth ask. */
  private mix({ context, tune, start, players }: Stage, warmth: number): void {
    const now = Math.max(0, context.currentTime + EARLY - start);
    for (const seated of players) {
      const wanted = level(seated.player, playsAt(tune, seated.player, now), warmth);
      if (Math.abs(wanted - seated.asked) < 0.005 && (wanted === seated.asked || (wanted > 0 && wanted < 1))) continue;
      seated.volume.gain.setTargetAtTime(wanted, context.currentTime, wanted > seated.asked ? 0.015 : 0.1);
      seated.asked = wanted;
    }
  }

  private sitDown(context: AudioContext, tune: Tune, lines: { player: Player; buffer: AudioBuffer }[], warmth: number): Stage {
    const volume = context.createGain();
    volume.connect(context.destination);
    const room = context.createConvolver();
    room.buffer = boards(context);
    const share = context.createGain();
    share.gain.value = ROOM;
    volume.connect(share).connect(room).connect(context.destination);

    const start = context.currentTime + EARLY;
    const players = lines.map(({ player, buffer }) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const own = context.createGain();
      const asked = level(player, playsAt(tune, player, 0), warmth);
      own.gain.value = asked;
      const seat = context.createStereoPanner();
      seat.pan.value = SEATS[player];
      source.connect(own).connect(seat).connect(volume);
      source.start(start);
      return { player, volume: own, source, asked };
    });
    return { context, tune, start, volume, players };
  }

  private leave({ context, volume, players }: Stage): void {
    volume.gain.cancelScheduledValues(context.currentTime);
    volume.gain.setTargetAtTime(0, context.currentTime, FAREWELL);
    for (const { source } of players) source.stop(context.currentTime + FAREWELL * 6);
    // The room's echo goes on for a moment, and then nothing holds on to any of it.
    players[0].source.addEventListener('ended', () => volume.disconnect());
    this.stage = null;
    this.open = false;
  }
}

/** What a clap would sound like in a small wooden room, a little different for each ear. */
function boards(context: AudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * 0.55);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (const ear of [0, 1]) {
    const rand = seeded(401 + ear * 60);
    const samples = buffer.getChannelData(ear);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      soft += (rand() * 2 - 1 - soft) * 0.4;
      samples[i] = soft * Math.exp((-6 * i) / length);
    }
  }
  return buffer;
}
