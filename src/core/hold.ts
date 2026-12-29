/** Seconds before a press is a hold. Longer than a slow tap by a small thumb. */
export const HOLD = 0.45;

/**
 * Tells a tap on Peck from a hold. A tap pecks at once. Only when it would put something down
 * does it wait for the button to come up, because by then she may have been asked to scratch.
 */
export class PeckPress {
  /** Seconds the button has been down, or null while it is up. */
  private down: number | null = null;
  private waiting = false;

  /** `putsDown` says whether a peck now would only put down what she carries, and she could scratch instead. */
  update(pressed: boolean, held: boolean, seconds: number, putsDown: () => boolean): { peck: boolean; hold: boolean } {
    let peck = false;
    if (pressed) {
      this.down = 0;
      this.waiting = putsDown();
      peck = !this.waiting;
    }
    if (this.down === null) return { peck, hold: false };
    if (!held) {
      peck ||= this.waiting;
      this.down = null;
      this.waiting = false;
      return { peck, hold: false };
    }
    if (!pressed) this.down += seconds;
    const hold = this.down >= HOLD;
    if (hold) this.waiting = false;
    return { peck, hold };
  }

  /** Whatever was pressed no longer counts. */
  forget(): void {
    this.down = null;
    this.waiting = false;
  }
}
