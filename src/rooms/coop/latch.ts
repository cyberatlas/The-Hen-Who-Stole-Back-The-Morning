import type { Fixture, Thing } from '../../core/beak';
import type { Ground, Spot } from '../../core/collide';
import { Stepper } from '../../puppet/stepper';
import type { Door } from './door';
import type { DoorPlace } from './layout';

/** Turns of the latch and the door, one per pose, 12 a second. It sticks in the snow, then gives. */
const OPENING: { latch: number; leaf: number }[] = [
  [0.45, 0], [0.95, 0], [1.05, 0], [1.0, 0.05], [1.0, 0.09], [1.0, 0.08], [1.0, 0.1], [0.98, 0.09],
  [0.95, 0.22], [0.7, 0.42], [0.3, 0.68], [-0.2, 0.96], [-0.5, 1.22], [-0.42, 1.46], [-0.3, 1.66],
  [-0.38, 1.84], [-0.34, 1.98], [-0.35, 2.08], [-0.35, 2.06], [-0.35, 2.02], [-0.35, 2.04],
].map(([latch, leaf]) => ({ latch, leaf }));

/** The bar jumps in its keeper and drops back. */
const RATTLE = [0.17, 0.04, 0.11, 0, 0.05, 0];
/** The yarn loop swings, less each time. */
const SWAY = [0.5, 0.1, -0.42, -0.2, 0.3, 0.12, -0.2, -0.05, 0.1, 0];
/** Poses between the small swings that show it can be pulled. */
const STIRS_EVERY = 34;
const STIR = 0.45;

/** How far she has to go before the latch forgets that it refused her. */
const FORGETS = 1.7;

/** How far beyond the doorway the step lets her go. */
export const STEP_DEPTH = 2.55;

/** The coop door's latch. It takes an empty beak; a full one only goes clonk. */
export class Latch implements Fixture {
  readonly spot: Spot;
  readonly gripHeight: number;
  readonly reach = 1.15;
  private readonly stepper = new Stepper();
  private state: 'shut' | 'opening' | 'open' = 'shut';
  private openedAt = 0;
  private rattledAt = -100;
  private refusedAlready = false;
  private near = false;

  constructor(
    private readonly door: Door,
    private readonly place: DoorPlace,
    private readonly ground: Ground,
  ) {
    const { position, width, latchHeight } = place;
    // The yarn loop, on the room's side of the door.
    this.spot = { x: position[0] + width / 2 - 0.19, z: position[2] + 0.15 };
    this.gripHeight = latchHeight - 0.2;
  }

  /** It refuses her once. The next peck puts down what she holds, so nobody gets stuck at the door. */
  answers(holding: Thing | null): boolean {
    return this.state === 'shut' && (holding === null || !this.refusedAlready);
  }

  refuses(holding: Thing | null): boolean {
    return holding !== null;
  }

  peck(holding: Thing | null): boolean {
    if (holding) {
      this.refusedAlready = true;
      this.rattledAt = this.stepper.pose;
    } else {
      this.state = 'opening';
      this.openedAt = this.stepper.pose;
    }
    return false;
  }

  /** True for a moment after a full beak has hit it. */
  get clonking(): boolean {
    return this.state === 'shut' && this.stepper.pose - this.rattledAt < 11;
  }

  /** True from the moment the bar lifts. */
  get opened(): boolean {
    return this.state !== 'shut';
  }

  /** True once she can walk through. */
  get clear(): boolean {
    return this.state === 'open';
  }

  get angle(): number {
    return this.door.leaf.rotation.y;
  }

  update(seconds: number, maude: Spot): void {
    const away = Math.hypot(maude.x - this.spot.x, maude.z - this.spot.z);
    if (away > FORGETS) this.refusedAlready = false;
    this.near = away <= this.reach;
    if (this.stepper.tick(seconds)) this.pose();
  }

  private pose(): void {
    const { latch, leaf, pull } = this.door;
    const { pose } = this.stepper;
    if (this.state !== 'shut') {
      const step = Math.min(OPENING.length - 1, pose - this.openedAt);
      latch.rotation.z = OPENING[step].latch;
      leaf.rotation.y = OPENING[step].leaf;
      // The loop hangs straight down, whatever the bar does.
      pull.rotation.z = -latch.rotation.z + (SWAY[Math.floor(step / 2)] ?? 0) * 0.5;
      if (step === OPENING.length - 1 && this.state === 'opening') {
        this.state = 'open';
        openDoorway(this.ground, this.place);
      }
      return;
    }
    const since = pose - this.rattledAt;
    latch.rotation.z = RATTLE[since] ?? 0;
    const stir = this.near ? (SWAY[pose % STIRS_EVERY] ?? 0) * STIR : 0;
    pull.rotation.z = SWAY[since] ?? stir;
  }
}

/** Lets her through the doorway and onto the step, and no further: the yard comes later. */
export function openDoorway(ground: Ground, { position, width }: DoorPlace): void {
  const { bounds, solids } = ground;
  const wall = bounds.minZ;
  bounds.minZ = wall - STEP_DEPTH;
  const box = { kind: 'box', minZ: bounds.minZ - 1, maxZ: wall } as const;
  solids.push(
    { ...box, minX: bounds.minX - 1, maxX: position[0] - width / 2 },
    { ...box, minX: position[0] + width / 2, maxX: bounds.maxX + 1 },
  );
}
