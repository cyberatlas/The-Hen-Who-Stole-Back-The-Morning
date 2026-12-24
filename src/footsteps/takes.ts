import type { Random } from '../core/random';

/** Picks one of several takes, never the same one twice in a row. */
export class Takes {
  private last = -1;

  constructor(private readonly count: number, private readonly rand: Random = Math.random) {}

  next(): number {
    // From all but the last one, so there is nothing to throw away and try again.
    const pick = Math.floor(this.rand() * (this.last < 0 ? this.count : this.count - 1));
    this.last = this.last >= 0 && pick >= this.last ? pick + 1 : pick;
    return this.last;
  }
}
