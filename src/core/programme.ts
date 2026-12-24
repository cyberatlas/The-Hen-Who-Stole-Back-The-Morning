import { choices, type Place } from '../music/places';
import type { Tune } from '../music/tunes';
import type { Band } from './band';

/** Seconds in a new place before the tune changes, so that dithering on the doorstep changes nothing. */
const SETTLE = 1.2;

const places = Object.keys(choices) as Place[];

/** Decides which tune the band plays, from where Maude is. */
export class Programme {
  /** Which of its tunes each place plays, or null for silence there. */
  private readonly picked: Record<Place, number | null> = { coop: 0, yard: 0, porch: 0 };
  private here: Place = 'coop';
  private elsewhere = 0;

  constructor(private readonly band: Pick<Band, 'learn' | 'play'>) {
    this.tell();
  }

  /** The place whose tune is on. */
  get place(): Place {
    return this.here;
  }

  get tune(): Tune | null {
    return this.at(this.here);
  }

  update(place: Place, seconds: number): void {
    this.elsewhere = place === this.here ? 0 : this.elsewhere + seconds;
    if (this.elsewhere < SETTLE) return;
    this.here = place;
    this.elsewhere = 0;
    this.band.play(this.tune);
  }

  /** The next tune for this place, and after the last one, silence. */
  next(): void {
    const picked = this.picked[this.here];
    const after = picked === null ? 0 : picked + 1;
    this.picked[this.here] = after < choices[this.here].length ? after : null;
    this.tell();
  }

  private at(place: Place): Tune | null {
    const picked = this.picked[place];
    return picked === null ? null : choices[place][picked];
  }

  private tell(): void {
    // The one for here first, because it is wanted first.
    const order = [this.here, ...places.filter((place) => place !== this.here)];
    this.band.learn(order.map((place) => this.at(place)).filter((tune) => tune !== null));
    this.band.play(this.tune);
  }
}
