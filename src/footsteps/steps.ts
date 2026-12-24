import type { Sound } from '../core/sound';
import { surfaces, type Style, type Surface } from './styles';
import { Takes } from './takes';
import { footstep, TAKES } from './voice';

/** The sound of Maude's feet in the game. */
export class Steps {
  /** How many could be heard, and the last ground they were heard on, for tests. */
  heard = 0;
  last: Surface | null = null;
  private readonly takes = new Map(surfaces.map((surface) => [surface, new Takes(TAKES)]));
  private chosen!: Style;

  constructor(private readonly sound: Pick<Sound, 'prepare' | 'playOver'>, style: Style) {
    this.style = style;
  }

  get style(): Style {
    return this.chosen;
  }

  set style(style: Style) {
    this.chosen = style;
    // All made now, so that no step is late.
    for (const surface of surfaces) for (let take = 0; take < TAKES; take++) this.sound.prepare(...this.make(surface, take));
  }

  land(surface: Surface): void {
    if (!this.sound.playOver(...this.make(surface, this.takes.get(surface)!.next()))) return;
    this.heard += 1;
    this.last = surface;
  }

  private make(surface: Surface, take: number): Parameters<Sound['playOver']> {
    const { chosen } = this;
    return [`step ${chosen.id} ${surface} ${take}`, (rate) => footstep(chosen, surface, take, rate)];
  }
}
