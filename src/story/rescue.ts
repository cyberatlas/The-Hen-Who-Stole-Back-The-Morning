import { PaperCard } from './card';
import type { CardText } from './performance';

/** Reginald never admits that he went looking for her. */
const LINES: CardText[] = [
  { lines: ['I, Reginald, was strolling.', 'You were in the way.'] },
  { lines: ['Do sit by something warm.', 'I have a morning to raise.'] },
  { lines: ['These wings are for display.', 'They are not for hens.'] },
];

/** Seconds for the night to close in, to read what he says, and to open up again. */
const CLOSES = 1;
const DARK = 3.2;
const OPENS = 0.9;

/** Maude got too cold. The picture closes like an iris cut from card, and she wakes up somewhere warm. */
export class Rescue {
  private readonly iris = document.createElement('div');
  private readonly card: PaperCard;
  private seconds: number | null = null;
  private carried = false;
  /** How often she has needed him. */
  times = 0;

  /** `carry` runs once it is dark, and puts her where it is warm. `lines` are what whoever carries her says, one each time. */
  constructor(private readonly parent: HTMLElement, private readonly carry: () => void, private readonly lines: CardText[] = LINES) {
    this.iris.className = 'iris';
    this.iris.hidden = true;
    parent.append(this.iris);
    this.card = new PaperCard(parent);
  }

  start(): void {
    if (this.busy) return;
    this.seconds = 0;
    this.carried = false;
    this.times += 1;
  }

  get busy(): boolean {
    return this.seconds !== null;
  }

  update(seconds: number): void {
    if (this.seconds === null) return;
    this.seconds += seconds;
    const { seconds: now } = this;
    if (now >= CLOSES && !this.carried) {
      this.carried = true;
      this.carry();
    }
    const over = now >= CLOSES + DARK + OPENS;
    const open = now < CLOSES ? 1 - now / CLOSES : Math.max(0, (now - CLOSES - DARK) / OPENS);
    // Twelve times a second, like everything that is moved by hand.
    const wide = Math.round(open * 12) / 12;
    this.iris.hidden = over;
    this.iris.style.setProperty('--open', String(wide ** 1.4));
    this.card.show(now > CLOSES + 0.2 && now < CLOSES + DARK ? this.lines[(this.times - 1) % this.lines.length] : null);
    this.card.place(this.parent.offsetWidth * 0.56, this.parent.offsetHeight * 0.55, -0.012);
    if (over) this.seconds = null;
  }
}
