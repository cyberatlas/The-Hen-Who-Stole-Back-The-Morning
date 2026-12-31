import * as THREE from 'three/webgpu';
import { seeded } from './craft';
import { GOOSE_HIP, GOOSE_LEG, gooseEyes, sheets, type GooseEye, type GoosePuppet, type Sheet } from './goose';

type Pair<T> = [T, T];
const { MathUtils } = THREE;

/** One held position. Turns are in radians. Pairs go +x side first, then the other. */
export interface GoosePose {
  /** How far the body rises on its legs. */
  lift: number;
  /** Positive tips the whole body forward. */
  pitch: number;
  roll: number;
  /** Down on the ground with his legs folded away: 0 standing, 1 sitting. */
  sit: number;
  /** The three pieces of his neck, from the bottom. Positive bends each one forward from the piece below. */
  neck: [number, number, number];
  /** Where his head points, whatever the neck is doing: positive look is towards +x, positive nod is down. */
  look: number;
  nod: number;
  tilt: number;
  jaw: number;
  /** Positive is a frown, negative is surprise. */
  brow: number;
  eyes: Pair<GooseEye>;
  /** Folded wings are different pieces from open ones, and each side can do as it likes. */
  open: Pair<boolean>;
  /** How high each open wing is held, how far its hand bends after it, and how far it comes round in front. */
  wings: Pair<number>;
  hands: Pair<number>;
  hug: Pair<number>;
  /** Open wing feathers: 0 hang straight down, 1.4 stream out behind. */
  trail: number;
  spread: number;
  /** Raises the folded wings off his sides. */
  shrug: number;
  tail: number;
  tailSpread: number;
  /** How far forward each leg is swung, and how high that foot is off the ground. */
  legs: Pair<number>;
  feet: Pair<number>;
  sheet: Sheet | null;
}

/** What he is doing. */
export type GooseAct =
  | 'guarding' | 'talking' | 'honking' | 'bellowing' | 'balancing' | 'sliding' | 'offering' | 'reading' | 'stamping'
  | 'satOn' | 'carrying' | 'saluting' | 'dozing' | 'asleep';

/** Seconds after which he goes back to guarding by himself. The rest go on until he is told something else. */
export const gooseActEnds: Partial<Record<GooseAct, number>> = { honking: 1.2, bellowing: 3, stamping: 2.9, saluting: 2.4 };
/** Seconds into each when the noise starts, so that sound and beak agree. */
export const HONK_AT = 0.16;
export const BELLOW_AT = 0.75;
/** Seconds into `stamping` when the foot comes down. */
export const STAMP_AT = 0.85;

const attention: GoosePose = {
  lift: 0, pitch: 0, roll: 0, sit: 0, neck: [0.28, -0.24, -0.08], look: 0, nod: 0.06, tilt: 0, jaw: 0, brow: 0.12, eyes: ['tired', 'tired'],
  open: [false, false], wings: [0.2, 0.2], hands: [0, 0], hug: [0, 0], trail: 0.3, spread: 0.6, shrug: 0,
  tail: 0, tailSpread: 0.1, legs: [0, 0], feet: [0, 0], sheet: null,
};
const both = (value: number): Pair<number> => [value, value];
const changed = (change: Partial<GoosePose>, from = attention): GoosePose => ({ ...from, ...change });

export function betweenGoosePoses(from: GoosePose, to: GoosePose, amount: number): GoosePose {
  const t = MathUtils.smoothstep(amount, 0, 1);
  const pose: Record<string, unknown> = { ...to };
  for (const key of Object.keys(to) as (keyof GoosePose)[]) {
    const [a, b] = [from[key], to[key]];
    if (typeof a === 'number' && typeof b === 'number') pose[key] = MathUtils.lerp(a, b, t);
    else if (Array.isArray(a) && Array.isArray(b) && typeof b[0] === 'number') pose[key] = b.map((value, i) => MathUtils.lerp(a[i] as number, value as number, t));
    // Pieces are swapped, not blended.
    else pose[key] = t < 0.5 ? a : b;
  }
  return pose as unknown as GoosePose;
}

/**
 * The pose for something he has been doing for `into` seconds. `look` is where the thing he
 * watches is, as a turn away from where his feet point, or null if there is nothing.
 */
export function goosePose(act: GooseAct, into: number, poseNumber: number, look: number | null = null): GoosePose {
  const every = (count: number) => Math.floor(poseNumber / count) % 2 === 0;
  const ramp = (from: number, to: number) => MathUtils.smoothstep(into, from, to);
  const shut: Pair<GooseEye> = ['shut', 'shut'];
  const blink = poseNumber % 47 > 44;
  switch (act) {
    case 'guarding': return guarding(poseNumber, look);
    case 'talking': {
      // Each word goes up his neck before it comes out.
      const word = every(2);
      return changed({
        neck: word ? [0.34, -0.26, 0.02] : [0.24, -0.22, -0.1], look: look ?? 0, nod: word ? 0.14 : 0.02, jaw: word ? 0.34 : 0.06,
        tilt: every(16) ? 0.12 : -0.08, brow: every(9) ? 0.3 : 0, eyes: blink ? shut : ['tired', 'tired'],
      });
    }
    case 'honking': return honking(into, look ?? 0, poseNumber, { at: HONK_AT, until: 0.95, size: 0.6 });
    case 'bellowing': return honking(into, look ?? 0, poseNumber, { at: BELLOW_AT, until: 2.4, size: 1 });
    case 'balancing': {
      // One wing up, one wing down, and then the other way round. His face admits nothing.
      const tip = Math.sin(poseNumber * 0.9) * 0.55;
      return changed({
        roll: tip * 0.14, neck: [0.2, -0.1, -0.14], look: (look ?? 0) * 0.5, eyes: ['wide', 'wide'], brow: -0.15, open: [true, true],
        wings: [0.3 + tip, 0.3 - tip], hands: both(0.12), trail: 0.75, spread: 0.9, tail: 0.15, tailSpread: 0.8,
      });
    }
    case 'sliding':
      return changed({
        roll: Math.sin(poseNumber * 0.55) * 0.035, pitch: -0.03, neck: [0.14, -0.14, 0], look: (look ?? 0) * 0.8, nod: -0.04,
        eyes: blink ? shut : ['stern', 'stern'], brow: 0.2, tailSpread: 0.3,
      });
    case 'offering': {
      // He holds it out, and then he holds it out a little further.
      const nudge = into > 1 && into % 1.6 < 0.5 ? 0.12 : 0;
      const reach = ramp(0, 0.4);
      return changed({
        pitch: 0.1 * reach, neck: [0.28 + (0.3 + nudge) * reach, -0.24 + 0.1 * reach, 0.12 * reach], look: (look ?? 0) * 0.8, nod: 0.05 - nudge,
        brow: nudge ? -0.35 : 0.1, eyes: nudge ? ['wide', 'wide'] : ['tired', 'tired'], sheet: 'bill',
      });
    }
    case 'reading': {
      // Along each line, and then back to the start of the next. The bill moves too.
      const line = (poseNumber % 14) / 14;
      return changed({
        neck: [0.12, 0.16, 0.2], look: 0.3 + line * 0.32, nod: 0.42 + (Math.floor(poseNumber / 14) % 3) * 0.05, tilt: -0.05, jaw: every(3) ? 0.12 : 0,
        brow: every(28) ? 0.35 : -0.2, eyes: ['stern', 'stern'], open: [true, false], wings: [0.42, 0.2], hands: [0.5, 0], hug: [0.95, 0], trail: 0, spread: 0.25, sheet: 'wing',
      });
    }
    case 'stamping': {
      const up = ramp(0.15, 0.55);
      const down = into >= STAMP_AT;
      const jolt = down && into < STAMP_AT + 0.17;
      const off = ramp(1.75, 2.05);
      const back = ramp(2.05, 2.3);
      const leg = down ? MathUtils.lerp(0.55, 0.7, off) * (1 - back) : 0.95 * up;
      return changed({
        lift: jolt ? -0.05 : 0, roll: (down ? 0.03 : 0.07) * up * (1 - back), pitch: down ? 0.03 : -0.06 * up,
        neck: down && !off ? [0.4, -0.1, 0.15] : [0.24, -0.2, 0], look: 0.15 * up, nod: down ? 0.5 : 0.3 * up, jaw: jolt ? 0.3 : 0,
        brow: down ? 0.1 : 0.45, eyes: jolt ? shut : down ? ['tired', 'tired'] : ['stern', 'stern'],
        legs: [leg, 0], feet: [down ? 0.12 * off * (1 - back) : 0.3 * up, 0], sheet: into < 0.1 ? null : down && off > 0.2 ? 'stamped' : 'ground',
        tailSpread: jolt ? 1 : 0.1,
      });
    }
    case 'satOn': {
      // Not a feather moves. Then he looks round to see if it is what he thinks it is.
      const first = into < 1.3;
      const at = (into - 1.3) % 6.5;
      const round = first ? 0 : MathUtils.smoothstep(at, 0, 0.5) - MathUtils.smoothstep(at, 2.1, 2.7);
      return changed({
        lift: -0.05 + (into < 0.25 ? -0.05 : 0), neck: [0.02, 0, 0.02 - round * 0.12], look: round * -2.2, nod: round * 0.16, tilt: round * -0.1,
        brow: first ? -0.5 : round > 0.5 ? 0.45 : 0.15, eyes: first ? ['wide', 'wide'] : round > 0.5 ? ['stern', 'stern'] : blink ? shut : ['tired', 'tired'],
        shrug: 0.12, tail: 0.25, tailSpread: 0.5,
      });
    }
    case 'carrying':
      return changed({
        pitch: -0.13, roll: every(5) ? 0.02 : -0.02, neck: [0.2, 0.05, 0.12], look: 0, nod: 0.02, jaw: 0.16, brow: -0.1, eyes: blink ? shut : ['tired', 'tired'], tail: -0.1, tailSpread: 0.4,
      });
    case 'saluting': {
      const up = ramp(0, 0.35) * (1 - ramp(1.9, 2.3));
      return changed({
        lift: 0.02 * up, neck: [0.14, -0.14, 0], look: (look ?? 0) * 0.5, nod: -0.05, brow: 0.05, eyes: into > 0.4 && into < 1.9 ? ['stern', 'stern'] : ['tired', 'tired'],
        open: [false, up > 0.15], wings: [0.2, 0.7 * up], hands: [0, 1.75 * up], hug: [0, 0.45 * up], trail: 0, spread: 0.12,
      });
    }
    case 'dozing': {
      // His head sinks, and he catches it.
      const sag = into % 2.6 < 2.1 ? MathUtils.smoothstep(into % 2.6, 0.3, 2) : 0;
      return changed({
        lift: -0.03 * sag, neck: [0.28 + sag * 0.35, -0.24 + sag * 0.35, -0.08 + sag * 0.3], nod: 0.06 + sag * 0.75, tilt: sag * 0.12,
        brow: sag ? -0.1 : -0.5, eyes: sag > 0.5 ? shut : sag ? ['tired', 'tired'] : ['wide', 'wide'],
      });
    }
    case 'asleep': {
      const breath = Math.sin((poseNumber / 44) * Math.PI * 2);
      return changed({
        lift: breath * 0.01, sit: 1, pitch: -0.02 + breath * 0.008, neck: [-0.62, -1.05, -0.5], look: Math.PI - 0.32, nod: 0.3, tilt: 0,
        brow: -0.1, eyes: shut, shrug: 0.42 + breath * 0.02, tail: -0.1,
      });
    }
  }
}

/** Back for a breath, then everything he has, out along his neck. */
function honking(into: number, look: number, poseNumber: number, { at, until, size }: { at: number; until: number; size: number }): GoosePose {
  if (into < at) {
    const breath = MathUtils.smoothstep(into, 0, at);
    return changed({ lift: 0.03 * breath * size, pitch: -0.16 * breath * size, neck: [0.28 - 0.5 * breath * size, -0.24 + 0.25 * breath, 0.1], look, nod: -0.05, brow: 0.4, eyes: ['shut', 'shut'], shrug: 0.15 * size });
  }
  if (into > until) return changed({ look, brow: 0.3, eyes: ['stern', 'stern'] });
  const shake = (poseNumber % 2 ? 1 : -1) * 0.05 * size;
  const wide = size > 0.8;
  return changed({
    pitch: 0.12 * size, lift: 0.02, neck: [0.28 + 0.45 * size, -0.24 + 0.3 * size, 0.1 + 0.12 * size], look: look + shake, nod: -0.16 * size, jaw: 0.35 + 0.4 * size,
    brow: 0.5, eyes: wide ? ['shut', 'shut'] : ['stern', 'stern'], open: [wide, wide], wings: both(0.5 + shake), hands: both(0.25), hug: both(-0.1), trail: 0.7, spread: 1,
    shrug: 0.25, tail: 0.3, tailSpread: 1,
  });
}

/** Very upright, a little asleep, and once in a while a weary look at the far bank for whoever should have relieved him. */
function guarding(poseNumber: number, look: number | null): GoosePose {
  const breath = Math.sin((poseNumber / 32) * Math.PI) * 0.008;
  const eyes: Pair<GooseEye> = poseNumber % 47 > 44 ? ['shut', 'shut'] : ['tired', 'tired'];
  const base = changed({ lift: breath, eyes });
  if (look !== null) return changed({ look, nod: 0.12, brow: 0.25, tilt: poseNumber % 90 > 66 ? 0.2 : 0 }, base);
  const at = poseNumber % 150;
  if (at < 44) return base;
  if (at < 66) return changed({ look: 0.9, neck: [0.2, -0.2, 0] }, base);
  if (at < 84) return changed({ look: -0.7 }, base);
  // A sigh.
  if (at < 104) return changed({ lift: -0.02, neck: [0.42, -0.14, 0.05], nod: 0.32, brow: -0.25, shrug: 0.05 }, base);
  return base;
}

const turn = new THREE.Euler();
const q = new THREE.Quaternion();

/** Moves the puppet's pieces into a pose, each a hair off, as if someone had touched it. */
export function setGoosePose(goose: GoosePuppet, pose: GoosePose, poseNumber: number): void {
  const { root, joints, wings, eyes, grain } = goose;
  const rand = seeded(4001 + (poseNumber % 100_000) * 7919);
  rand();
  const touch = (size = 0.01) => (rand() - 0.5) * 2 * size;

  const { body, neckLow, neckMiddle, neckHigh, head } = joints;
  const down = pose.sit * 0.42;
  body.position.y = GOOSE_HIP + pose.lift - down;
  body.rotation.set(pose.pitch + touch(0.005), 0, pose.roll + touch(0.005));
  [neckLow, neckMiddle, neckHigh].forEach((piece, i) => piece.rotation.set(pose.neck[i] + touch(0.008), pose.look * 0.12, touch(0.006)));
  // The head points where it wants to, so everything the neck and body did is taken off first.
  q.copy(body.quaternion).multiply(neckLow.quaternion).multiply(neckMiddle.quaternion).multiply(neckHigh.quaternion).invert();
  turn.set(pose.nod + touch(), pose.look + touch(), pose.tilt + pose.roll + touch(), 'YXZ');
  head.quaternion.setFromEuler(turn).premultiply(q);
  joints.jaw.rotation.set(pose.jaw, 0, touch(0.015));
  // The quills are built hanging down. This lays them out behind him.
  joints.tail.rotation.set(1.78 + pose.tail + touch(0.02), touch(0.015), 0);
  goose.tailSpread(pose.tailSpread);

  ([['Right', 1], ['Left', -1]] as const).forEach(([name, side], i) => {
    const folded = joints[`folded${name}`];
    folded.visible = !pose.open[i];
    // Folded tips meet over his tail.
    folded.rotation.set(-0.1 + pose.shrug * 0.35 + touch(0.01), side * (0.14 + pose.shrug * 0.1), side * (pose.shrug * 0.5 - 0.06) + touch(0.01));
    joints[`mount${name}`].rotation.x = pose.trail;
    const { shoulder, hand, spread } = wings[i];
    shoulder.visible = pose.open[i];
    shoulder.rotation.set(0, -side * pose.hug[i] + touch(0.015), side * pose.wings[i] + touch(0.02));
    hand.rotation.set(0, 0, side * pose.hands[i] + touch(0.02));
    if (pose.open[i]) spread(pose.spread);
    joints[`brow${name}`].rotation.set(0, 0, side * pose.brow * 0.9 + touch(0.03));
    const swing = pose.legs[i] + pose.sit * 1.4;
    const leg = joints[`leg${name}`];
    leg.rotation.set(-swing, 0, 0);
    // A stiff leg, so the hip gives way to keep the foot on the ground.
    leg.position.y = 0.04 + pose.feet[i] + GOOSE_LEG * Math.cos(swing);
    joints[`foot${name}`].rotation.set(swing * (pose.feet[i] > 0.02 ? 0.45 : 1), 0.18 * side, 0);
    for (const card of gooseEyes) eyes[i][card].visible = pose.eyes[i] === card;
  });
  for (const sheet of sheets) goose.sheets[sheet].visible = pose.sheet === sheet;
  // The outline breathes by less than a finger's width, and the fibres jump.
  root.scale.set(1 + touch(0.003), 1 + touch(0.003), 1 + touch(0.003));
  for (const texture of grain) texture.offset.set(rand() * 0.06, rand() * 0.06);
}
