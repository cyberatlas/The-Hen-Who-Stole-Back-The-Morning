import { seeded } from './craft';
import type { JointName, Puppet } from './maude';
import { WALK_SPEED } from './walk';

/** Turns added to a joint's resting pose: [pitch, yaw, roll]. Forward pitch tips a piece towards the beak. */
export type Turns = Partial<Record<JointName, [number, number, number]>>;

export interface Pose {
  turns: Turns;
  /** How far both legs lean away from upright. She sinks as they spread, so her feet stay down. */
  spread: number;
  /** How far the body is lifted off the legs. */
  lift: number;
  eyesShut: boolean;
}

/**
 * Ground covered by one step of each foot, in units of a hen 1 unit tall. A longer
 * stride slows her bob without slowing her down. `LEG_SWING` has to grow with it,
 * or her feet slide.
 */
export const STRIDE = 0.76;
const LEG_SWING = 0.72;

/**
 * One pose of Maude's walk. `travelled` places her feet, `effort` is 0 standing
 * to 1 at full speed. The same inputs always give the same pose.
 */
export function maudePose(pose: number, travelled: number, effort: number): Pose {
  const touch = seeded(pose * 7919 + 101);
  // The first numbers from neighbouring seeds are alike.
  for (let i = 0; i < 3; i++) touch();
  /** As if a hand had nudged the piece while posing it. */
  const nudge = (size: number) => (touch() - 0.5) * 2 * size * (0.35 + 0.65 * effort);

  const cycle = (travelled / STRIDE) * Math.PI * 2;
  const right = Math.cos(cycle);
  const passing = Math.sin(cycle);
  /** Leans towards the foot on the ground. */
  const waddle = -passing * effort;
  /** Forward with each footfall and back in between, twice a cycle. */
  const bob = Math.cos(cycle * 2) * effort;

  /** The foot that moves forward is also lifted, by folding at the ankle. */
  const leg = (swing: number, lift: number): { hip: number; ankle: number; foot: number } => {
    const hip = -swing * LEG_SWING * effort;
    const ankle = Math.max(0, lift) * 1.1 * effort;
    return { hip, ankle, foot: -(hip + ankle) * (lift > 0 ? 0.45 : 1) };
  };
  const rightLeg = leg(right, -passing);
  const leftLeg = leg(-right, passing);

  const glance = standingGlance(pose) * (1 - effort);
  return {
    spread: Math.abs(rightLeg.hip),
    lift: (0.02 * Math.abs(passing) * effort) + nudge(0.004),
    eyesShut: pose % 41 < 2 || pose % 97 === 50,
    turns: {
      hipRight: [rightLeg.hip, 0, 0], ankleRight: [rightLeg.ankle, 0, 0], footRight: [rightLeg.foot, 0, 0],
      hipLeft: [leftLeg.hip, 0, 0], ankleLeft: [leftLeg.ankle, 0, 0], footLeft: [leftLeg.foot, 0, 0],
      // She rocks onto whichever foot is on the ground, and leads with her chest.
      body: [0.05 * effort + nudge(0.012), -0.07 * right * effort, 0.1 * waddle + nudge(0.012)],
      neck: [0.12 * effort + 0.24 * bob + nudge(0.02), glance * 0.45, -0.06 * waddle],
      // The head stays level while the neck pumps under it.
      head: [-0.12 * effort - 0.2 * bob + nudge(0.02), glance * 0.55, -0.05 * waddle + nudge(0.02)],
      comb: [0, 0, -0.14 * waddle + nudge(0.05)],
      wattleRight: [-0.35 * bob + nudge(0.06), 0, 0.12 * waddle],
      wattleLeft: [-0.35 * bob + nudge(0.06), 0, 0.12 * waddle],
      wingRight: [-0.05 * bob + nudge(0.015), 0, 0.09 * effort + 0.05 * waddle],
      wingLeft: [-0.05 * bob + nudge(0.015), 0, -0.09 * effort + 0.05 * waddle],
      tail: [-0.08 * bob + nudge(0.02), -0.14 * waddle, 0],
    },
  };
}

/** Standing still, she looks one way for a while, then snaps round to another. */
function standingGlance(pose: number): number {
  const hold = 22;
  const pick = seeded(Math.floor(pose / hold) * 6151 + 17);
  for (let i = 0; i < 3; i++) pick();
  const way = pick();
  return way < 0.4 ? 0 : (way - 0.7) * 2.2;
}

/** How hard she is working, from her speed. Even a slow creep takes proper steps. */
export function effortAt(speed: number): number {
  return speed <= 0 ? 0 : Math.min(1, 0.45 + 0.55 * (speed / WALK_SPEED));
}

/** Puts poses on a puppet, always starting from how she was built. */
export class Poser {
  private readonly hipHeight: number;
  private readonly rest: { name: JointName; x: number; y: number; z: number }[];

  constructor(private readonly puppet: Puppet) {
    this.hipHeight = puppet.joints.hipRight.position.y;
    this.rest = (Object.keys(puppet.joints) as JointName[]).map((name) => {
      const { x, y, z } = puppet.joints[name].rotation;
      return { name, x, y, z };
    });
  }

  show({ turns, spread, lift, eyesShut }: Pose): void {
    for (const { name, x, y, z } of this.rest) {
      const [pitch, yaw, roll] = turns[name] ?? [0, 0, 0];
      this.puppet.joints[name].rotation.set(x + pitch, y + yaw, z + roll);
    }
    const sink = this.hipHeight * (1 - Math.cos(spread));
    const { body, hipRight, hipLeft } = this.puppet.joints;
    body.position.y = lift - sink;
    hipRight.position.y = hipLeft.position.y = this.hipHeight - sink;
    for (const card of this.puppet.shutEyes) card.visible = eyesShut;
  }
}
