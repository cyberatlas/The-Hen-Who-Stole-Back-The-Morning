import { nearby, songs, tunes, type Place } from '../music/places';
import type { Tune } from '../music/tunes';
import type { Band } from './band';

/** Seconds in a new place before the tune changes, so that dithering on the doorstep changes nothing. */
const SETTLE = 1.2;
/** Seconds after a tap before the band turns to the new song, so that tapping past a few doesn't make it learn them all. */
const PONDER = 0.5;

/** Decides which tune the band plays: the one that belongs where Maude is, unless the player picks another. */
export class Programme {
  private here: Place = 'coop';
  private elsewhere = 0;
  /** The player's own choice, or null to leave it to the game. */
  private picked: { song: Tune; taps: number } | null = null;
  private pondering = 0;

  constructor(private readonly band: Pick<Band, 'learn' | 'play'>) {
    this.tell();
  }

  /** The place Maude has settled in. */
  get place(): Place {
    return this.here;
  }

  get automatic(): boolean {
    return this.picked === null;
  }

  get song(): Tune {
    return this.picked?.song ?? tunes[this.here];
  }

  update(place: Place, seconds: number): void {
    if (this.pondering > 0) {
      this.pondering -= seconds;
      if (this.pondering <= 0) this.tell();
    }
    this.elsewhere = place === this.here ? 0 : this.elsewhere + seconds;
    if (this.elsewhere < SETTLE) return;
    const far = !nearby[this.here].includes(place);
    this.here = place;
    this.elsewhere = 0;
    if (this.pondering > 0) return;
    if (far) this.tell();
    else if (this.automatic) this.band.play(this.song);
  }

  /** From automatic to the song after the one playing, on through all of them, and back to automatic. */
  next(): void {
    const taps = (this.picked?.taps ?? 0) + 1;
    const song = songs[(songs.indexOf(this.song) + 1) % songs.length];
    this.picked = taps > songs.length ? null : { song, taps };
    this.pondering = PONDER;
  }

  /** The song that is wanted now comes first. While the player picks, the other places can wait. */
  private tell(): void {
    this.band.learn(this.automatic ? [...new Set([this.song, ...nearby[this.here].map((place) => tunes[place])])] : [this.song, tunes[this.here]]);
    this.band.play(this.song);
  }
}
