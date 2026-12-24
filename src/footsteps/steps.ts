import type { Sound } from '../core/sound';
import { surfaces, type Style, type Surface } from './styles';
import { Takes } from './takes';
import { footstep, landing, TAKES } from './voice';

/** The sound of Maude's feet in the game. */
export class Steps {
  /** How many landings after a hop could be heard. */
  landings = 0;
  /** How many could be heard, and the last ground they were heard on, for tests. */
  heard = 0;
  last: Surface | null = null;
  private readonly takes = new Map(surfaces.map((surface) => [surface, new Takes(TAKES)]));

  constructor(private readonly sound: Pick<Sound, 'prepare' | 'playOver'>, readonly style: Style) {
    // All made now, so that no step is late.
    for (const surface of surfaces) for (let take = 0; take < TAKES; take++) {
      this.sound.prepare(...this.make(surface, take));
      this.sound.prepare(...this.both(surface, take));
    }
  }

  land(surface: Surface): void {
    if (!this.sound.playOver(...this.make(surface, this.takes.get(surface)!.next()))) return;
    this.heard += 1;
    this.last = surface;
  }

  /** Both feet at once, after a hop. */
  touchDown(surface: Surface): void {
    if (!this.sound.playOver(...this.both(surface, this.takes.get(surface)!.next()))) return;
    this.landings += 1;
    this.last = surface;
  }

  private both(surface: Surface, take: number): Parameters<Sound['playOver']> {
    const { style } = this;
    return [`landing ${style.id} ${surface} ${take}`, (rate) => landing(style, surface, take, rate)];
  }

  private make(surface: Surface, take: number): Parameters<Sound['playOver']> {
    const { style } = this;
    return [`step ${style.id} ${surface} ${take}`, (rate) => footstep(style, surface, take, rate)];
  }
}
