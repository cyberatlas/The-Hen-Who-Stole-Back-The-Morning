import type { CardText } from './performance';

/** Long enough to read two short lines twice. */
const CARD_SECONDS = 3.4;
const GAP = 0.25;

/** Someone saying a few cards, one after another. The player can walk about meanwhile. */
export class Talk {
  private queue: CardText[] = [];
  private left = 0;

  /** Says this after whatever is still to be said. `onCard` in the constructor runs as each card appears. */
  constructor(private readonly onCard: () => void = () => {}) {}

  say(cards: readonly CardText[]): void {
    if (this.queue.length === 0) this.left = 0;
    this.queue.push(...cards);
    if (this.left === 0) this.start();
  }

  /** Stops at once: something more important has come up. */
  hush(): void {
    this.queue = [];
    this.left = 0;
  }

  get talking(): boolean {
    return this.queue.length > 0;
  }

  get words(): CardText | null {
    return this.left > GAP ? this.queue[0] : null;
  }

  update(seconds: number): void {
    if (!this.talking) return;
    this.left -= seconds;
    if (this.left > 0) return;
    this.queue.shift();
    if (this.talking) this.start();
    else this.left = 0;
  }

  private start(): void {
    this.left = CARD_SECONDS + GAP;
    this.onCard();
  }
}
