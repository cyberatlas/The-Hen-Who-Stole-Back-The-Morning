import { seeded } from '../core/random';
import type { Posture } from './broody';
import type { JointName, Puppet } from './maude';
import type { Kick, ScratchFrame } from './scratch';
import { WALK_SPEED } from './walk';

/** Turns added to a joint's resting pose: [pitch, yaw, roll]. Forward pitch tips a piece towards the beak. */
export type Turns = Partial<Record<JointName, [number, number, number]>>;

export interface Pose {
  turns: Turns;
  /** How far both legs lean away from upright. She sinks as they spread, so her feet stay down. */
  spread: number;
  /** How far both legs are folded away under her: 0 standing, 1 sitting. */
  fold?: number;
  /** How far the body is lifted off the legs. */
  lift: number;
  /** How far all of her is off the floor. */
  hop: number;
  eyesShut: boolean;
}

/**
 * Ground covered by one step of each foot, in units of a hen 1 unit tall. A longer
 * stride slows her bob without slowing her down. `LEG_SWING` has to grow with it,
 * or her feet slide.
 */
export const STRIDE = 0.76;
const LEG_SWING = 0.72;

/** What her head and beak are busy with. */
export interface Doing {
  /** Something hangs from her beak. */
  carrying: boolean;
  /** Turn of the head towards something that has caught her eye, or null. */
  noticing: number | null;
  /** The peck under way, or null. `step` counts its poses from 0. */
  peck: { aim: PeckAim; step: number } | null;
  /** Poses since something refused her because her beak was full, or null. */
  balk?: number | null;
  /** What hopping or sitting adds. */
  posture?: Partial<Posture> | null;
  /** What scratching adds, while she is at it. */
  scratch?: ScratchFrame | null;
}

/** At the floorboards, at something standing on them, or up at a peg. */
export type PeckAim = 'floor' | 'low' | 'high';

interface PeckFrame {
  body: number;
  neck: number;
  head: number;
  jaw: number;
  hop?: number;
  wings?: number;
  /** How much of the carrying posture shows through. */
  carry: number;
}

const WIND_UP: PeckFrame = { body: -0.16, neck: -0.3, head: 0.14, jaw: 0, carry: 1 };
const RECOVER: PeckFrame = { body: -0.07, neck: -0.12, head: 0.05, jaw: 0, carry: 1 };

/** Wind up, dive, touch, come away, settle. Pitches in radians, measured against her beak's height. */
const PECKS: Record<PeckAim, PeckFrame[]> = {
  floor: [
    WIND_UP,
    { body: 0.32, neck: 0.5, head: 0.1, jaw: 0.2, carry: 0 },
    { body: 0.6, neck: 0.9, head: 0.3, jaw: 0.1, carry: 0 },
    { body: 0.25, neck: 0.3, head: 0, jaw: 0, carry: 0.6 },
    RECOVER,
  ],
  low: [
    WIND_UP,
    { body: 0.12, neck: 0.15, head: 0, jaw: 0.45, carry: 0 },
    { body: 0.23, neck: 0.29, head: 0.02, jaw: 0.4, carry: 0 },
    { body: 0.05, neck: 0.05, head: 0, jaw: 0, carry: 0.6 },
    RECOVER,
  ],
  // Too high for her, so she flaps up to it.
  high: [
    { body: 0.12, neck: 0.12, head: -0.22, jaw: 0, wings: 0.2, carry: 0 },
    { body: -0.06, neck: 0.1, head: -0.1, jaw: 0.3, hop: 0.24, wings: 0.95, carry: 0 },
    { body: 0.02, neck: 0.06, head: -0.08, jaw: 0.45, hop: 0.42, wings: 0.45, carry: 0 },
    { body: 0, neck: 0, head: 0, jaw: 0, hop: 0.2, wings: 0.9, carry: 0.7 },
    { body: 0.1, neck: 0.08, head: -0.08, jaw: 0, wings: 0.25, carry: 1 },
  ],
};
/** The pose in which her beak lands. */
export const PECK_LANDS = 2;
export const PECK_POSES = 5;

/**
 * Clonk. She jumps back, blinks at the thing that refused her, turns round to the
 * player, and looks down her beak at what is in it, and up again.
 * [neck pitch, head pitch, head yaw, head tilt]
 */
const BALK: { look: [number, number, number, number]; wings?: number; hop?: number; shut?: boolean; hold: number }[] = [
  { look: [-0.42, 0.1, 0, 0], wings: 0.75, hop: 0.07, shut: true, hold: 1 },
  { look: [-0.36, 0.05, 0, 0], wings: 0.45, shut: true, hold: 1 },
  { look: [-0.2, 0, 0, 0.45], hold: 3 },
  { look: [-0.2, 0, 0, 0], hold: 6 },
  { look: [-0.05, 0.7, 0, 0], hold: 5 },
  { look: [-0.05, 0.7, 0, 0], shut: true, hold: 1 },
  { look: [-0.05, 0.7, 0, 0], hold: 3 },
  { look: [-0.22, -0.05, 0, -0.42], hold: 8 },
];
export const BALK_POSES = BALK.reduce((sum, { hold }) => sum + hold, 0);

function balkAt(step: number): (typeof BALK)[number] | undefined {
  let left = step;
  return BALK.find(({ hold }) => (left -= hold) < 0);
}

/** The neck reaches out to hold a thing clear of her chest, with the beak shut on its handle. */
const CARRY = { body: 0.06, neck: 0.24, head: -0.24, jaw: 0.1 };

const IDLE: Doing = { carrying: false, noticing: null, peck: null };

/**
 * One pose of Maude's walk. `travelled` places her feet, `effort` is 0 standing
 * to 1 at full speed. The same inputs always give the same pose.
 */
export function maudePose(pose: number, travelled: number, effort: number, { carrying, noticing, peck, balk, posture, scratch }: Doing = IDLE): Pose {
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
  /** A kick folds the foot as she tells it to, and not to keep it flat. */
  const kicked = ({ hip, ankle, foot }: ReturnType<typeof leg>, kick?: Kick | null) => (
    kick ? { hip: hip + kick.hip, ankle: ankle + kick.ankle, foot: foot - (kick.hip + kick.ankle) * 0.45 + kick.toes } : { hip, ankle, foot }
  );
  const [rightStep, leftStep] = [leg(right, -passing), leg(-right, passing)];
  const [rightLeg, leftLeg] = [kicked(rightStep, scratch?.right), kicked(leftStep, scratch?.left)];

  const frame = peck && PECKS[peck.aim][peck.step];
  const puzzled = frame || balk == null ? undefined : balkAt(balk);
  const [balkNeck, balkHead, balkYaw, balkTilt] = puzzled?.look ?? [0, 0, 0, 0];
  // Looking about would fling the lantern around, so with a full beak she mostly looks ahead.
  const idleGlance = standingGlance(pose) * (1 - effort) * (carrying ? 0.3 : 1);
  const glance = frame || puzzled ? 0 : scratch ? scratch.yaw : (noticing ?? idleGlance);
  const carry = carrying ? (frame?.carry ?? 1) : 0;
  /** Her neck pumps less with something swinging from it. */
  const pump = bob * (1 - 0.5 * carry);
  const { fold = 0, body = 0, roll = 0, neck = 0, head = 0, wings: spreadWings = 0, raise = 0, tail = 0, shut = false } = scratch?.posture ?? posture ?? {};
  const wings = (frame?.wings ?? puzzled?.wings ?? 0) + spreadWings;
  return {
    spread: Math.abs(rightStep.hip),
    fold,
    lift: (0.02 * Math.abs(passing) * effort) + nudge(0.004),
    hop: frame?.hop ?? puzzled?.hop ?? 0,
    eyesShut: shut || (puzzled ? puzzled.shut === true : !frame && (pose % 41 < 2 || pose % 97 === 50)),
    turns: {
      hipRight: [rightLeg.hip, 0, 0], ankleRight: [rightLeg.ankle, 0, 0], footRight: [rightLeg.foot, 0, 0],
      hipLeft: [leftLeg.hip, 0, 0], ankleLeft: [leftLeg.ankle, 0, 0], footLeft: [leftLeg.foot, 0, 0],
      // She rocks onto whichever foot is on the ground, and leads with her chest.
      body: [0.05 * effort + CARRY.body * carry + (frame?.body ?? 0) + body + nudge(0.012), -0.07 * right * effort, 0.1 * waddle + roll + nudge(0.012)],
      neck: [0.12 * effort + 0.24 * pump + CARRY.neck * carry + (frame?.neck ?? 0) + balkNeck + neck + nudge(0.02), glance * 0.45, -0.06 * waddle],
      // The head stays level while the neck pumps under it.
      head: [-0.12 * effort - 0.2 * pump + CARRY.head * carry + (frame?.head ?? 0) + balkHead + head + nudge(0.02), glance * 0.55 + balkYaw, -0.05 * waddle + balkTilt + nudge(0.02)],
      jaw: [CARRY.jaw * carry + (frame?.jaw ?? 0), 0, 0],
      comb: [0, 0, -0.14 * waddle - roll * 1.5 + nudge(0.05)],
      wattleRight: [-0.35 * bob + nudge(0.06), 0, 0.12 * waddle - roll],
      wattleLeft: [-0.35 * bob + nudge(0.06), 0, 0.12 * waddle - roll],
      wingRight: [raise - 0.05 * bob + nudge(0.015), -spreadWings * 0.3, 0.09 * effort + 0.05 * waddle + wings],
      wingLeft: [raise - 0.05 * bob + nudge(0.015), spreadWings * 0.3, -0.09 * effort + 0.05 * waddle - wings],
      tail: [tail - 0.08 * bob + nudge(0.02), -0.14 * waddle + roll, 0],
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

/** How far each part of a leg leans when she sits, in radians from upright. */
const FOLDED = { thigh: 1.2, shank: 1.3 };

/** Puts poses on a puppet, always starting from how she was built. */
export class Poser {
  private readonly hipHeight: number;
  private readonly thigh: number;
  private readonly shank: number;
  private readonly rest: { name: JointName; x: number; y: number; z: number }[];

  constructor(private readonly puppet: Puppet) {
    this.hipHeight = puppet.joints.hipRight.position.y;
    this.thigh = -puppet.joints.ankleRight.position.y;
    this.shank = -puppet.joints.footRight.position.y;
    this.rest = (Object.keys(puppet.joints) as JointName[]).map((name) => {
      const { x, y, z } = puppet.joints[name].rotation;
      return { name, x, y, z };
    });
  }

  show({ turns, spread, fold = 0, lift, eyesShut }: Omit<Pose, 'hop'>): void {
    for (const { name, x, y, z } of this.rest) {
      const [pitch, yaw, roll] = turns[name] ?? [0, 0, 0];
      this.puppet.joints[name].rotation.set(x + pitch, y + yaw, z + roll);
    }
    const { body, hipRight, hipLeft, ankleRight, ankleLeft, footRight, footLeft } = this.puppet.joints;
    // The thigh swings forward, the shank back under it, and the foot stays flat.
    const thighTurn = -FOLDED.thigh * fold;
    const shankTurn = FOLDED.shank * fold;
    for (const hip of [hipRight, hipLeft]) hip.rotation.x += thighTurn;
    for (const ankle of [ankleRight, ankleLeft]) ankle.rotation.x += shankTurn - thighTurn;
    for (const foot of [footRight, footLeft]) foot.rotation.x -= shankTurn;
    const sink = this.hipHeight * (1 - Math.cos(spread))
      + this.thigh * (1 - Math.cos(thighTurn)) + this.shank * (1 - Math.cos(shankTurn));
    body.position.y = lift - sink;
    hipRight.position.y = hipLeft.position.y = this.hipHeight - sink;
    for (const card of this.puppet.shutEyes) card.visible = eyesShut;
  }
}
