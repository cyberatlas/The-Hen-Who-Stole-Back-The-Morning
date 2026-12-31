import * as THREE from 'three/webgpu';
import type { Fixture, Thing } from '../../core/beak';
import type { Ground, Solid, Spot } from '../../core/collide';
import type { Digging } from '../../core/digging';
import type { NoiseName } from '../../foley/noises';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import type { MorningName, Remembered } from '../../story/mornings';
import { strawRing } from '../coop/furniture';
import { card, random } from '../craft';
import { buildEgg } from './egg';
import { places, type HidingPlace } from './places';

const TALL = 0.36;
/** How far its foot is under the snow while it is stuck there, and once she has dug it out. */
const STUCK = 0.24;
const FREED = 0.16;
/** Coming this near, an egg stirs, every so many poses. That is all the pointing there is. */
const STIRS = { near: 3.2, every: 38 };
const ROCKS = [0.2, 0.06, -0.15, -0.05, 0.1, 0.03, -0.05, 0];
/** Going away makes it forget that it refused a full beak. */
const FORGETS = 1.8;

class HiddenEgg implements Fixture {
  readonly gripHeight = 0.24;
  readonly spot: Spot;
  readonly stand = new THREE.Group();
  readonly solid: Solid | null;
  private readonly body: THREE.Group;
  private refusedAlready = false;
  /** She is on top of it, sitting on an egg without knowing. It wouldn't be the first time. */
  private under = false;
  private rockedAt = -100;
  /** Seconds left for the slip that says how to get at it. */
  hint = 0;
  gone = false;

  /** `level` is how high the snow lay there before anybody dug. */
  constructor(readonly place: HidingPlace, foot: Spot, readonly level: number, private readonly pose: () => number, private readonly stuck: () => boolean, private readonly does: { knock(): void; open(): void }) {
    this.spot = foot;
    this.body = buildEgg(place.name, TALL);
    this.body.rotation.x = -0.12;
    this.stand.add(this.body);
    this.solid = place.inside ? null : { kind: 'circle', ...foot, radius: 0.13 };
    this.rock();
  }

  /** She stretches a little for something she has freed her beak for: what she put down may stand in her way. */
  get reach(): number {
    return this.refusedAlready ? 1.7 : 1.25;
  }

  /** Like the latch: it bumps a full beak once, and the next peck puts down what she holds. */
  answers(holding: Thing | null): boolean {
    return !this.gone && !this.under && (holding === null || !this.refusedAlready);
  }

  refuses(holding: Thing | null): boolean {
    return holding !== null;
  }

  /** Stuck fast, it has to be scratched out first. */
  wantsMore(): boolean {
    return !this.gone;
  }

  peck(holding: Thing | null): boolean {
    this.rockedAt = this.pose();
    if (holding) this.refusedAlready = true;
    else if (!this.stuck()) {
      this.does.open();
      return false;
    } else this.hint = 5;
    this.does.knock();
    return false;
  }

  /** How far from her, or nothing once it is gone. */
  update(maude: Spot, seconds: number): number {
    const away = Math.hypot(maude.x - this.spot.x, maude.z - this.spot.z);
    this.under = away < 0.3;
    if (away > FORGETS) {
      this.refusedAlready = false;
      this.hint = 0;
    }
    this.hint = this.stuck() ? Math.max(0, this.hint - seconds) : 0;
    return away;
  }

  /** True as it knocks against something, all by itself. */
  stir(near: boolean): boolean {
    const now = this.pose();
    const stirs = near && now - this.rockedAt > STIRS.every;
    if (stirs) this.rockedAt = now;
    this.rock();
    return stirs;
  }

  private rock(): void {
    this.body.rotation.z = this.place.lean + (ROCKS[this.pose() - this.rockedAt] ?? 0);
  }
}

/** The eggs hidden in one place. Pecking one with an empty beak opens it. */
export class HiddenEggs {
  readonly group = new THREE.Group();
  readonly fixtures: HiddenEgg[];
  private readonly stepper = new Stepper();

  /** `middle` is where the place counts from, and `snow` how high the snow lies. `open` runs when she opens one. */
  constructor(
    where: keyof typeof places,
    middle: Spot,
    snow: (spot: Spot) => number,
    private readonly ground: Ground,
    private readonly digging: Digging,
    private readonly remembered: Remembered,
    private readonly play: (noise: NoiseName) => void,
    open: (name: MorningName) => void,
  ) {
    this.fixtures = places[where].map((place) => {
      const foot = { x: middle.x + place.at.x, z: middle.z + place.at.z };
      const dig = `egg ${place.name}`;
      if (place.buried) digging.add({ name: dig, spot: foot, reach: 1.25, radius: 0.72, depth: 0.2, kicks: 5, open: () => !remembered.has(place.name) });
      const egg = new HiddenEgg(place, foot, snow(foot), () => this.stepper.pose, () => place.buried === true && !digging.isDug(dig), {
        knock: () => play('egg'),
        open: () => {
          remembered.find(place.name);
          this.clear();
          open(place.name);
        },
      });
      egg.stand.position.set(foot.x, egg.level + (place.buried ? -STUCK : place.up), foot.z);
      this.group.add(egg.stand);
      if (place.nest) this.group.add(fallenNest(foot, egg.level));
      if (egg.solid) ground.solids.push(egg.solid);
      return egg;
    });
    this.clear();
  }

  /** How long a slip should still say that this one wants digging out. */
  get wantsDigging(): boolean {
    return this.fixtures.some(({ hint }) => hint > 0);
  }

  update(maude: Spot, seconds: number): void {
    this.clear();
    const newPose = this.stepper.tick(seconds);
    for (const egg of this.fixtures) {
      if (egg.gone) continue;
      const away = egg.update(maude, seconds);
      if (egg.place.buried) {
        const sunk = this.digging.isDug(`egg ${egg.place.name}`) ? FREED : STUCK;
        const wanted = egg.level - sunk;
        // It comes up a bit with each kick, a pose at a time.
        if (newPose) egg.stand.position.y += Math.max(-0.05, Math.min(0.05, wanted - egg.stand.position.y));
      }
      if (newPose && egg.stir(away < STIRS.near)) this.play('egg');
    }
  }

  /** Takes away what she has found, now or on an earlier visit. */
  private clear(): void {
    for (const egg of this.fixtures ?? []) {
      if (egg.gone || !this.remembered.has(egg.place.name)) continue;
      egg.gone = true;
      egg.stand.visible = false;
      if (egg.solid) this.ground.solids.splice(this.ground.solids.indexOf(egg.solid), 1);
    }
  }
}

/** A crows' nest that has come down in the wind, with two of their feathers. */
function fallenNest({ x, z }: Spot, y: number): THREE.Group {
  const group = new THREE.Group();
  const rand = random(613);
  group.position.set(x, y + 0.02, z);
  const straw = strawRing(0.3, 130, rand);
  straw.castShadow = false;
  group.add(straw);
  for (const [at, turn] of [[[0.5, 0.2], 0.7], [[-0.42, 0.42], 2.4]] as const) {
    const feather = new THREE.Mesh(new THREE.CircleGeometry(0.1, 8).scale(0.4, 1.8, 1).rotateX(-Math.PI / 2), card(palette.tin));
    feather.position.set(at[0], 0.03, at[1]);
    feather.rotation.y = turn;
    group.add(feather);
  }
  return group;
}
