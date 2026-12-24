/** What is written on a paper card: two short lines at most. */
export interface CardText {
  lines: [string] | [string, string];
  /** Shouted: bigger letters. */
  loud?: boolean;
}

/** One step of a small scene. */
export interface Beat<Id extends string = string> {
  id: Id;
  seconds: number;
  card?: CardText;
}

export interface Moment<Id extends string> {
  beat: Beat<Id>;
  /** Seconds since this beat began. */
  into: number;
}

/** Plays a list of beats in order, once each time it is started. */
export class Performance<Id extends string> {
  readonly length: number;
  private elapsed: number | null = null;
  private current: Beat<Id> | null = null;
  private done: (() => void) | undefined;

  constructor(
    private readonly beats: Beat<Id>[],
    private readonly onBeat: (beat: Beat<Id>) => void = () => {},
  ) {
    this.length = beats.reduce((sum, { seconds }) => sum + seconds, 0);
  }

  get playing(): boolean {
    return this.elapsed !== null;
  }

  /** Starts from the first beat. While it is already playing, this does nothing and returns false. */
  start(done?: () => void): boolean {
    if (this.playing) return false;
    this.done = done;
    this.elapsed = 0;
    this.current = null;
    this.arrive();
    return true;
  }

  /** Jumps ahead to a beat while playing. */
  skipTo(id: Id): void {
    if (this.elapsed === null) return;
    this.elapsed = 0;
    for (const beat of this.beats) {
      if (beat.id === id) break;
      this.elapsed += beat.seconds;
    }
    this.arrive();
  }

  advance(seconds: number): void {
    if (this.elapsed === null) return;
    this.elapsed += seconds;
    if (this.elapsed < this.length) {
      this.arrive();
      return;
    }
    this.elapsed = null;
    this.current = null;
    const { done } = this;
    this.done = undefined;
    done?.();
  }

  /** The current beat, or null when nothing is playing. */
  now(): Moment<Id> | null {
    return this.elapsed === null ? null : this.at(this.elapsed);
  }

  /** The beat at a given time, whether or not it is playing. */
  at(seconds: number): Moment<Id> {
    let start = 0;
    for (const beat of this.beats) {
      if (seconds < start + beat.seconds) return { beat, into: seconds - start };
      start += beat.seconds;
    }
    const last = this.beats[this.beats.length - 1];
    return { beat: last, into: last.seconds };
  }

  private arrive(): void {
    const { beat } = this.at(this.elapsed!);
    if (beat === this.current) return;
    this.current = beat;
    this.onBeat(beat);
  }
}
