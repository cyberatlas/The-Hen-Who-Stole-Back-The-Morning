import type { Sound } from '../core/sound';
import { Takes } from '../footsteps/takes';
import { tapOut } from '../footsteps/voice';
import { noises, type Noise, type NoiseName } from './noises';

/** Sounds with a tune have a take for each of its notes. The rest have this many. */
const TAKES = 4;

const names = Object.keys(noises) as NoiseName[];
const takesOf = (name: NoiseName) => (noises[name] as Noise).tune?.length ?? TAKES;

/** One take of a noise. The same take always comes out the same. */
export function noise(name: NoiseName, take: number, rate: number): Float32Array<ArrayBuffer> {
  const recipe: Noise = noises[name];
  return tapOut(recipe, 5003 + (names.indexOf(name) * 16 + take) * 7919, take, rate, recipe.volume, 0.008);
}

/** The person at the side of the table who makes the noises. */
export class Foley {
  /** What could be heard, for tests. */
  readonly heard: NoiseName[] = [];
  private readonly takes = new Map(names.map((name) => [name, new Takes(takesOf(name))]));
  private readonly unmade: [NoiseName, number][] = names.flatMap((name) => Array.from({ length: takesOf(name) }, (_, take): [NoiseName, number] => [name, take]));

  constructor(private readonly sound: Pick<Sound, 'prepare' | 'playOver'>) {}

  /** Makes one or two sounds ahead of time. Called every frame, so that the game never stops to make them all. */
  practise(): void {
    const next = this.unmade.shift();
    if (next) this.sound.prepare(...this.make(...next));
  }

  play(name: NoiseName): void {
    if (this.sound.playOver(...this.make(name, this.takes.get(name)!.next()))) this.heard.push(name);
    if (this.heard.length > 40) this.heard.shift();
  }

  private make(name: NoiseName, take: number): Parameters<Sound['playOver']> {
    return [`${name} ${take}`, (rate) => noise(name, take, rate)];
  }
}
