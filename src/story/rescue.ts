import { PaperCard } from './card';
import type { CardText } from './performance';

/** Reginald never admits that he went looking for her. */
const LINES: CardText[] = [
  { lines: ['I, Reginald, was strolling.', 'You were in the way.'] },
  { lines: ['Do sit by something warm.', 'I have a morning to raise.'] },
  { lines: ['These wings are for display.', 'They are not for hens.'] },
];

/** What he adds when she went out without her light: it stands somewhere in the coop, or still hangs by the door. */
const LIGHTS = {
  left: { lines: ['You forgot your lantern.', 'I, Reginald, forget nothing.'] },
  hanging: { lines: ['There’s a lantern by the door.', 'Even I would take it.'] },
} as const satisfies Record<string, CardText>;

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
  private words: CardText | null = null;
  /** How often she has needed him. */
  times = 0;
  private spoken = 0;

  /** `carry` runs once it is dark, and puts her where it is warm. `lines` are what whoever carries her says, one each time. */
  constructor(private readonly parent: HTMLElement, private readonly carry: () => void, private readonly lines: readonly CardText[] = LINES) {
    this.iris.className = 'iris';
    this.iris.hidden = true;
    parent.append(this.iris);
    this.card = new PaperCard(parent);
  }

  /** `special` replaces what he would say: where in the coop she has left her lantern, or other words altogether. */
  start(special: keyof typeof LIGHTS | CardText | null = null): void {
    if (this.busy) return;
    this.words = typeof special === 'string' ? LIGHTS[special] : special ?? this.lines[this.spoken++ % this.lines.length];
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
    this.card.show(now > CLOSES + 0.2 && now < CLOSES + DARK ? this.words : null);
    this.card.place(this.parent.offsetWidth * 0.56, this.parent.offsetHeight * 0.55, -0.012);
    if (over) this.seconds = null;
  }
}
