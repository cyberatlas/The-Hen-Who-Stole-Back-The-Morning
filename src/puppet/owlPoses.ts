import { MathUtils } from 'three/webgpu';
import { seeded } from './craft';
import { OWL_HIP, owlEyes, type OwlEye, type OwlPuppet } from './owl';

/** One held position. Turns are in radians, and zero is how it was built. */
export interface OwlPose {
  /** How far the body rises on its legs. */
  lift: number;
  /** Positive tips the whole body forward. 1.2 is flying. */
  pitch: number;
  /** Leans the body over to one side. */
  roll: number;
  /** The head, on its own: positive looks to its right, all the way round behind if it likes. */
  look: number;
  /** Positive looks down. */
  nod: number;
  /** The polite tilt. */
  tilt: number;
  jaw: number;
  /** Positive raises the ears or eyebrows. */
  ears: number;
  /** Folded wings are a different piece from open ones. */
  open: boolean;
  /** How high the open wings are held, and how far the hands bend after them. */
  wings: number;
  hands: number;
  /** Positive brings the open wings round in front. */
  hug: number;
  /** The wing feathers, from a shut fan to a full one. */
  spread: number;
  tail: number;
  tailSpread: number;
  /** Positive swings the feet forward, negative tucks them behind. */
  legs: number;
  eyes: [right: OwlEye, left: OwlEye];
}

/** What it is doing. */
export type OwlAct = 'perched' | 'talking' | 'sorry' | 'dozing' | 'asleep' | 'waking' | 'crouching' | 'flying' | 'gliding' | 'landing' | 'swooping';

const sitting: OwlPose = {
  lift: 0, pitch: 0.06, roll: 0, look: 0, nod: 0, tilt: 0, jaw: 0, ears: 0, open: false, wings: 0.2, hands: 0, hug: 0, spread: 0.15,
  tail: 0.1, tailSpread: 0, legs: 0, eyes: ['mild', 'mild'],
};
const inTheAir: OwlPose = { ...sitting, pitch: 1.2, nod: -1.1, open: true, wings: 0.05, spread: 1, tail: -0.05, tailSpread: 0.6, legs: -0.5 };

const changed = (pose: OwlPose, change: Partial<OwlPose>): OwlPose => ({ ...pose, ...change });

export function betweenPoses(from: OwlPose, to: OwlPose, amount: number): OwlPose {
  const t = MathUtils.smoothstep(amount, 0, 1);
  const pose = { ...to };
  for (const key of Object.keys(to) as (keyof OwlPose)[]) {
    if (key !== 'eyes' && key !== 'open') pose[key] = MathUtils.lerp(from[key], to[key], t);
  }
  // Pieces are swapped, not blended.
  if (t < 0.5) [pose.eyes, pose.open] = [from.eyes, from.open];
  return pose;
}

/** A wingbeat in eight poses: a slow push down, and a quick, folded lift. */
const BEAT = [
  { wings: 0.75, hands: 0.1 }, { wings: 0.45, hands: 0.25 }, { wings: 0.1, hands: 0.2 }, { wings: -0.28, hands: 0.05 },
  { wings: -0.42, hands: -0.2 }, { wings: -0.1, hands: -0.6 }, { wings: 0.35, hands: -0.65 }, { wings: 0.65, hands: -0.3 },
];

/**
 * The pose for something it has been doing for `into` seconds. `look` is where the
 * light is, as a turn away from where its feet point, or null if it isn't watching anything.
 */
export function owlPose(act: OwlAct, into: number, poseNumber: number, look: number | null = null): OwlPose {
  const every = (count: number) => Math.floor(poseNumber / count) % 2 === 0;
  switch (act) {
    case 'perched': return perched(poseNumber, look);
    case 'talking': {
      // It bows first. It was brought up well.
      const bow = MathUtils.smoothstep(into, 0, 0.3) * (1 - MathUtils.smoothstep(into, 0.6, 0.95));
      return changed(sitting, {
        pitch: 0.06 + bow * 0.36, nod: bow * 0.2, look: look ?? 0, tilt: into > 0.95 ? (every(14) ? 0.2 : -0.12) : 0,
        jaw: into > 0.85 && every(2) ? 0.5 : 0, ears: bow > 0.4 ? -0.35 : every(7) ? 0.18 : 0,
        eyes: bow > 0.6 ? ['shut', 'shut'] : ['mild', 'mild'],
      });
    }
    case 'sorry':
      return changed(sitting, {
        lift: -0.03, pitch: 0.34, nod: 0.12, look: (look ?? 0) * 0.8, tilt: 0.3, jaw: into > 0.3 && into < 1.5 && every(2) ? 0.35 : 0, ears: -0.5,
        eyes: poseNumber % 24 < 2 ? ['shut', 'shut'] : ['wide', 'wide'],
      });
    case 'dozing': {
      // Still threatening somebody, and losing the thread.
      const sag = (from: number, to: number) => MathUtils.smoothstep(into, from, to);
      const caughtItself = into > 1.5 && into < 2.1;
      const deep = caughtItself ? 0 : into < 1.5 ? sag(0.2, 1.4) * 0.7 : sag(2.1, 3.1);
      return changed(sitting, {
        lift: -0.03 * deep, nod: deep * 0.42, tilt: deep * 0.22, look: (look ?? 0) * (1 - deep), ears: caughtItself ? 0.35 : -0.45 * deep,
        jaw: deep < 0.5 && every(3) ? 0.3 : 0, eyes: caughtItself ? ['wide', 'wide'] : deep > 0.45 ? ['shut', deep > 0.65 ? 'shut' : 'mild'] : ['mild', 'mild'],
      });
    }
    case 'asleep': {
      const breath = Math.sin((poseNumber / 42) * Math.PI * 2);
      return changed(sitting, { lift: -0.03 + breath * 0.012, pitch: 0.08 + breath * 0.02, nod: 0.42 + breath * 0.05, tilt: 0.22, ears: -0.45, jaw: breath > 0.3 ? 0.18 : 0, eyes: ['shut', 'shut'] });
    }
    case 'waking':
      return changed(sitting, {
        lift: into < 0.5 ? 0.05 : 0, ears: into < 1.4 ? 0.45 : 0.1, look: into < 0.5 ? 0 : into < 1 ? -0.9 : into < 1.5 ? 0.9 : look ?? 0,
        eyes: into < 1.7 ? ['wide', 'wide'] : ['mild', 'mild'],
      });
    case 'crouching':
      return changed(sitting, { lift: -0.09, pitch: 0.5, nod: -0.35, open: into > 0.12, wings: 1.0, hands: 0.2, spread: 0.6, ears: -0.3, eyes: ['keen', 'keen'] });
    case 'flying':
      return changed(inTheAir, { ...BEAT[poseNumber % BEAT.length], lift: [-0.03, 0, 0.04, 0.07, 0.06, 0.02, -0.02, -0.04][poseNumber % 8], ears: -0.4 });
    case 'gliding':
      return changed(inTheAir, { wings: 0.12 + (every(5) ? 0.02 : 0), hands: 0.12, ears: -0.4 });
    case 'landing':
      // Standing on the air, with everything spread to stop.
      return changed(inTheAir, { pitch: -0.12, nod: 0.15, wings: every(2) ? 0.62 : 0.18, hands: 0.15, hug: 0.4, legs: 0.6, tail: 0.3, tailSpread: 1, ears: 0.2, eyes: ['wide', 'wide'] });
    case 'swooping':
      return changed(inTheAir, { pitch: 0.2, nod: 0.12, wings: every(3) ? 0.72 : 0.6, hands: 0.3, hug: 0.3, legs: 1.15, tail: 0.35, tailSpread: 1, jaw: 0.35, ears: -0.5, eyes: ['keen', 'keen'] });
  }
}

/** Minding its own business: a slow breath, a blink, and now and then a look right round behind. */
function perched(poseNumber: number, look: number | null): OwlPose {
  const breath = Math.sin((poseNumber / 30) * Math.PI) * 0.01;
  const blink = poseNumber % 43 > 40;
  const base = changed(sitting, { lift: breath, eyes: blink ? ['shut', 'shut'] : ['mild', 'mild'] });
  if (look !== null) return changed(base, { look, tilt: poseNumber % 80 > 56 ? 0.32 : 0, eyes: blink ? ['shut', 'shut'] : ['keen', 'keen'] });
  const at = poseNumber % 168;
  if (at < 40) return base;
  if (at < 64) return changed(base, { look: -0.8 });
  if (at < 84) return changed(base, { tilt: 0.45, ears: 0.2 });
  // Its body has no part in this.
  if (at < 130) return changed(base, { look: MathUtils.smoothstep(at, 84, 94) * 2.9 - MathUtils.smoothstep(at, 118, 130) * 2.9, ears: 0.1 });
  return base;
}

/** Moves the puppet's pieces into a pose, each a hair off, as if someone had touched it. */
export function setOwlPose(owl: OwlPuppet, pose: OwlPose, poseNumber: number): void {
  const { root, joints, wings, eyes, grain } = owl;
  const rand = seeded(2003 + (poseNumber % 100_000) * 7919);
  rand();
  const touch = (size = 0.012) => (rand() - 0.5) * 2 * size;

  joints.body.position.y = OWL_HIP + pose.lift;
  joints.body.rotation.set(pose.pitch + touch(0.006), touch(0.008), pose.roll + touch(0.006));
  joints.head.rotation.set(pose.nod + touch(), pose.look + touch(), pose.tilt + touch());
  joints.jaw.rotation.set(pose.jaw, 0, touch(0.02));
  joints.tail.rotation.set(pose.tail + touch(0.02), touch(0.015), touch(0.01));
  owl.tailSpread(pose.tailSpread);
  ([['Right', 1], ['Left', -1]] as const).forEach(([name, side], i) => {
    joints[`folded${name}`].visible = !pose.open;
    joints[`folded${name}`].rotation.set(touch(0.015), 0, side * 0.03 + touch(0.015));
    const { shoulder, hand, spread } = wings[i];
    shoulder.visible = pose.open;
    shoulder.rotation.set(0, -side * pose.hug + touch(0.015), side * pose.wings + touch(0.02));
    hand.rotation.set(0, 0, side * pose.hands + touch(0.02));
    if (pose.open) spread(pose.spread);
    joints[`tuft${name}`].rotation.set(-0.12 + touch(0.03), 0, -side * pose.ears * -0.7 + touch(0.03));
    // The body tips over feet that stay flat on the branch.
    const planted = pose.open && pose.legs !== 0 ? -pose.legs : -pose.pitch;
    joints[`leg${name}`].rotation.set(planted + touch(0.01), 0, 0);
    for (const card of owlEyes) eyes[i][card].visible = pose.eyes[i] === card;
  });
  // The outline breathes by less than a finger's width, and the fibres jump.
  root.children[0].scale.set(1 + touch(0.004), 1 + touch(0.004), 1 + touch(0.004));
  for (const texture of grain) texture.offset.set(rand() * 0.06, rand() * 0.06);
}
