import type { Order, Recording } from '../music/worker';
import type { Player, Tune } from '../music/tunes';
import { seeded } from './random';
import type { Sound } from './sound';

const RATE = 44100;
/** Where each player sits, from -1 at the left to 1 at the right. */
const SEATS: Record<Player, number> = { bass: 0, strings: -0.35, box: 0.35 };
/** How much of the coop's boards you hear around them. */
const ROOM = 0.22;
/** How quickly they hush for someone, and come back, in seconds. */
const HUSH = 0.2;
const RETURN = 0.9;

/** The music. It has its own way out, so it and the sound effects never cut each other off. */
export class Band {
  private readonly maker = new Worker(new URL('../music/worker.ts', import.meta.url), { type: 'module' });
  private wanted: Tune | null = null;
  private recording: Recording | null = null;
  private stage: { context: AudioContext; volume: GainNode; sources: AudioBufferSourceNode[] } | null = null;
  private open = false;
  /** True after a tune is picked by hand, which should be heard at once. */
  private audition = false;

  constructor(private readonly sound: Pick<Sound, 'live'>) {
    this.maker.addEventListener('message', ({ data }: MessageEvent<Recording>) => {
      if (data.name === this.wanted?.name) this.recording = data;
    });
  }

  /**
   * Changes the tune, or stops with null. A new one starts from the top as soon as
   * it is made, or, if someone is performing, when they are done. `atOnce` won't wait.
   */
  choose(tune: Tune | null, atOnce = false): void {
    this.audition = atOnce;
    this.leave();
    this.recording = null;
    this.wanted = tune;
    if (tune) this.maker.postMessage({ tune, rate: RATE } satisfies Order);
  }

  /** The tune in hand, or null while it is still being made. */
  get ready(): string | null {
    return this.recording?.name ?? null;
  }

  get playing(): boolean {
    return this.stage !== null && this.open;
  }

  /** `hush` while someone performs. */
  update(hush: boolean): void {
    if (!hush) this.audition = false;
    const { live } = this.sound;
    if (!live || !this.recording) return;
    // A new way out: the old one took everything on it along.
    if (this.stage && this.stage.context !== live) this.stage = null;
    const open = !hush || this.audition;
    if (!this.stage) {
      if (!open) return;
      this.stage = this.sitDown(live, this.recording);
      this.open = true;
    }
    if (open === this.open) return;
    this.open = open;
    this.stage.volume.gain.setTargetAtTime(open ? 1 : 0, live.currentTime, open ? RETURN / 3 : HUSH);
  }

  private sitDown(context: AudioContext, { lines, rate }: Recording) {
    const volume = context.createGain();
    volume.connect(context.destination);
    const room = context.createConvolver();
    room.buffer = boards(context);
    const share = context.createGain();
    share.gain.value = ROOM;
    volume.connect(share).connect(room).connect(context.destination);

    const start = context.currentTime + 0.05;
    const sources = lines.map(({ player, samples }) => {
      const buffer = context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const seat = context.createStereoPanner();
      seat.pan.value = SEATS[player];
      source.connect(seat).connect(volume);
      source.start(start);
      return source;
    });
    return { context, volume, sources };
  }

  private leave(): void {
    if (!this.stage) return;
    const { context, volume, sources } = this.stage;
    volume.gain.cancelScheduledValues(context.currentTime);
    volume.gain.setTargetAtTime(0, context.currentTime, 0.05);
    for (const source of sources) source.stop(context.currentTime + 0.4);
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
