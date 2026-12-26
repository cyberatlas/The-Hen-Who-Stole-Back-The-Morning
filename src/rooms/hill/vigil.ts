/**
 * Holding still, as a rule: what counts, what it does, and what happens when. No pictures
 * and no sounds in here. Time only counts while she sits and the player leaves her be.
 */

/** Two ways to hold still, to compare. */
export const ways = [
  { id: 'off', name: 'hands off' },
  /** A finger resting on the screen, or the space bar held down. */
  { id: 'resting', name: 'hand resting' },
] as const;
export type Way = (typeof ways)[number]['id'];

export const LENGTH = 100;
/** The wind drops, and so does the knocking from inside the egg. Then Tallow comes. */
export const HUSH = { from: 69, silent: 73, back: 91 };
/** Gusts that try to get her up: when, and for how long. */
const GUSTS = [{ at: 17.5, long: 3 }, { at: 41, long: 3.2 }, { at: 65, long: 3.6 }];

/** Seconds until the world has calmed down around her, and until one push has stirred it up again. */
const CALMS = 3.5;
const STIRS = 0.3;
/** Seconds lost for each second of fidgeting, and for each second off the egg. */
const LOSES = { fidgeting: 2, away: 0.6 };

export interface Doing {
  sitting: boolean;
  /** Pushing, pecking, hopping, dragging: anything but keeping still. */
  restless: boolean;
  /** A finger rests on the screen. Only matters in the `resting` way. */
  resting: boolean;
}

export class Vigil {
  way: Way = 'off';
  /** Seconds of keeping still that count. */
  held = 0;
  /** How quiet it is around her: 0 stirred up, 1 calm. */
  calm = 0;
  /** Seconds since the shell cracked, or null. */
  morning: number | null = null;
  /** How often she was disturbed. */
  fidgets = 0;
  private wasRestless = false;

  /** `marks` are the times at which friends arrive. Whoever has come stays, so she never falls back further than that. */
  constructor(private readonly marks: number[]) {}

  reset(): void {
    this.held = this.calm = this.fidgets = 0;
    this.morning = null;
    this.wasRestless = false;
  }

  update({ sitting, restless, resting }: Doing, seconds: number): void {
    if (this.morning !== null) {
      this.morning += seconds;
      return;
    }
    if (sitting && restless && !this.wasRestless) this.fidgets += 1;
    this.wasRestless = restless;
    const still = sitting && !restless && (this.way === 'off' || resting);
    this.calm = still ? Math.min(1, this.calm + seconds / CALMS) : Math.max(0, this.calm - seconds / (restless ? STIRS : CALMS));
    if (still) this.held += seconds * Math.min(1, 0.3 + this.calm * 2);
    // Letting go of the screen only stops the clock.
    else if (!sitting || restless) this.held = Math.max(this.floor, this.held - seconds * (sitting ? LOSES.fidgeting : LOSES.away));
    if (this.held >= LENGTH) {
      this.held = LENGTH;
      this.morning = 0;
    }
  }

  private get floor(): number {
    return this.marks.reduce((floor, mark) => (mark <= this.held ? mark : floor), 0);
  }

  /** 0 to 1, rising and falling within each gust. */
  get gust(): number {
    if (this.morning !== null) return 0;
    return GUSTS.reduce((most, { at, long }) => {
      const through = (this.held - at) / long;
      return through > 0 && through < 1 ? Math.max(most, Math.sin(through * Math.PI)) : most;
    }, 0);
  }

  /** How much of a hush lies over everything, 0 to 1. */
  get hush(): number {
    const { held } = this;
    if (held < HUSH.from) return 0;
    const inward = Math.min(1, (held - HUSH.from) / (HUSH.silent - HUSH.from));
    return held < HUSH.back ? inward : Math.max(0, 1 - (held - HUSH.back) / 4);
  }

  /** How hard the wind blows, 0 to 1. It drops while she keeps still. */
  get wind(): number {
    if (this.morning !== null) return Math.max(0, 0.05 - this.morning * 0.02);
    const usual = 0.72 - 0.56 * this.calm;
    return Math.max(this.gust, usual * (1 - 0.85 * (this.held < HUSH.back ? this.hush : 1) * this.calm));
  }

  /** How brightly the egg glows, 0 to 1. A fidget shows in it at once. */
  get glow(): number {
    if (this.morning !== null) return 1;
    const warmed = this.held <= 0 ? 0 : 0.1 + 0.9 * (this.held / LENGTH) ** 0.9;
    return warmed * (0.45 + 0.55 * this.calm) * (1 - 0.72 * this.hush);
  }

  /** Seconds between two knocks from inside the egg, or null while there are none. */
  get knocks(): number | null {
    if (this.morning !== null || this.held < 3 || this.hush > 0.75 || this.calm < 0.15) return null;
    return 2.5 - 1.6 * (this.held / LENGTH);
  }
}
