import { tunes, type Place } from '../music/places';
import type { Band } from './band';

/** Seconds in a new place before the tune changes, so that dithering on the doorstep changes nothing. */
const SETTLE = 1.2;

/** Decides which tune the band plays, from where Maude is. */
export class Programme {
  private here: Place = 'coop';
  private elsewhere = 0;

  constructor(private readonly band: Pick<Band, 'learn' | 'play'>) {
    // The coop's comes first, because it is wanted first.
    band.learn([tunes.coop, tunes.yard, tunes.porch]);
    band.play(tunes.coop);
  }

  /** The place whose tune is on. */
  get place(): Place {
    return this.here;
  }

  update(place: Place, seconds: number): void {
    this.elsewhere = place === this.here ? 0 : this.elsewhere + seconds;
    if (this.elsewhere < SETTLE) return;
    this.here = place;
    this.elsewhere = 0;
    this.band.play(tunes[place]);
  }
}
