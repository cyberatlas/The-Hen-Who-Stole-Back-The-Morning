import type { NoiseName } from './noises';

/** Listens for things that start, and has the noise made that goes with each. */
export class Ear {
  private readonly before = new Map<string, unknown>();

  constructor(private readonly play: (name: NoiseName) => void) {}

  /** Sounds as something becomes true. */
  starts(name: NoiseName, now: boolean): void {
    if (this.changes(name, now) && now) this.play(name);
  }

  /** Whether something is different from the last time it was asked. The first time, it never is. */
  changes(what: string, now: unknown): boolean {
    const known = this.before.has(what);
    const before = this.before.get(what);
    this.before.set(what, now);
    return known && before !== now;
  }
}
