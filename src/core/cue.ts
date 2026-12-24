import type { Sound } from './sound';

/** Seconds to wait for the sound to wake up. After that the show goes on without it. */
const PATIENCE = 2;

/**
 * Holds a scene back until it can be heard. A page is silent until the first tap,
 * and Safari takes a moment to wake its sound after one, so a scene that starts by
 * itself, or at once, loses its first line.
 */
export class Cue {
  private waited: number | null = null;

  constructor(
    private readonly sound: Pick<Sound, 'awake'>,
    private readonly begin: () => void,
  ) {}

  get waiting(): boolean {
    return this.waited !== null;
  }

  ask(): void {
    this.waited ??= 0;
  }

  update(seconds: number): void {
    if (this.waited === null) return;
    this.waited += seconds;
    if (!this.sound.awake && this.waited < PATIENCE) return;
    this.waited = null;
    this.begin();
  }
}
