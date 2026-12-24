/** What the air is like where Maude stands. */
export interface Air {
  /** Beside something that gives off heat: a lamp, a stove, the coop. */
  heated: boolean;
  /** Close to her lantern. */
  lantern: boolean;
  /** Out of the wind, but no warmer for it. */
  sheltered: boolean;
}

/** Seconds from frozen to warm beside a stove, and from warm to frozen out in the open. */
const THAWS = 3;
const FREEZES = 48;
/** A lantern keeps the worst of the night off, but it is only a small one. The whole band plays down to 0.58 (`src/music/arrange.ts`), so keep it above that. */
const LANTERN = { keeps: 0.62, thaws: 14, chills: 80 };

/** How warm Maude is: 1 is warm, 0 is as cold as a hen can get. There is no number on screen, only her feathers and the frost. */
export class Warmth {
  value = 1;

  get frozen(): boolean {
    return this.value === 0;
  }

  update({ heated, lantern, sheltered }: Air, seconds: number): void {
    if (heated) this.value = Math.min(1, this.value + seconds / THAWS);
    else if (lantern) {
      this.value = this.value > LANTERN.keeps
        ? Math.max(LANTERN.keeps, this.value - seconds / LANTERN.chills)
        : Math.min(LANTERN.keeps, this.value + seconds / LANTERN.thaws);
    } else if (!sheltered) this.value = Math.max(0, this.value - seconds / FREEZES);
  }

  /** How badly it shows, from 0 to 1. The chill she has beside her lantern doesn't. */
  get chill(): number {
    return Math.min(1, Math.max(0, (LANTERN.keeps - this.value) / 0.56));
  }
}
