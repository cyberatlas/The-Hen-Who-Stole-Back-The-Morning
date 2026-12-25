import { MathUtils } from 'three/webgpu';
import type { CrowBeat } from '../story/failedCrow';
import type { Moment } from '../story/performance';
import { seeded } from './craft';
import { eyeCards, type EyeCard, type Rooster } from './reginald';

/** One held position, as turns of each joint in radians. Zero is how he was built. */
export interface RoosterPose {
  /** How far the body rises on its legs. */
  lift: number;
  /** Positive tips forward. */
  lean: number;
  neck: number;
  head: number;
  /** Positive looks to his right. */
  look: number;
  jaw: number;
  /** How far the wings stand away from his sides. */
  wings: number;
  /** How far the wing tips are thrown up behind him. */
  raise: number;
  /** Positive raises the tail. */
  tail: number;
  /** How far the comb flops over. */
  comb: number;
  eyes: [right: EyeCard, left: EyeCard];
}

type Turns = Omit<RoosterPose, 'eyes'>;

const proud: RoosterPose = {
  lift: 0, lean: -0.04, neck: -0.08, head: 0.08, look: 0, jaw: 0, wings: 0, raise: 0, tail: 0.02, comb: 0, eyes: ['proud', 'proud'],
};
/** Winding up: down and in, before going up and out. */
const wound: RoosterPose = {
  lift: -0.07, lean: 0.22, neck: 0.34, head: 0.22, look: 0, jaw: 0, wings: 0.16, raise: -0.1, tail: -0.12, comb: 0, eyes: ['shut', 'shut'],
};
const crowing: RoosterPose = {
  lift: 0.01, lean: -0.24, neck: -0.2, head: -0.5, look: 0, jaw: 0.8, wings: 0.4, raise: 0.3, tail: 0.02, comb: -0.05, eyes: ['shut', 'shut'],
};
const woundTight: RoosterPose = {
  ...wound, lift: -0.11, lean: 0.36, neck: 0.55, head: 0.3, wings: 0.3, tail: -0.24,
};
const crowingLouder: RoosterPose = {
  ...crowing, lift: 0.05, lean: -0.36, neck: -0.28, head: -0.62, jaw: 1.05, wings: 0.6, raise: 1.0, tail: -0.08, comb: -0.1,
};
const listening: RoosterPose = {
  ...proud, lean: 0.02, neck: 0.02, head: 0.02, wings: 0, jaw: 0.06, eyes: ['wide', 'wide'],
};
const deflated: RoosterPose = {
  lift: -0.08, lean: 0.12, neck: 0.42, head: 0.2, look: 0, jaw: 0, wings: 0.05, raise: -0.12, tail: -0.85, comb: 0.6, eyes: ['worried', 'worried'],
};

function between(from: RoosterPose, to: RoosterPose, amount: number): RoosterPose {
  const t = MathUtils.smoothstep(amount, 0, 1);
  const pose = { ...to };
  for (const key of Object.keys(to) as (keyof RoosterPose)[]) {
    if (key !== 'eyes') pose[key] = MathUtils.lerp(from[key], to[key], t);
  }
  // Cards are swapped, not blended.
  if (t < 0.5) pose.eyes = from.eyes;
  return pose;
}

const changed = (pose: RoosterPose, change: Partial<RoosterPose>): RoosterPose => ({ ...pose, ...change });

/** The pose for a moment of the scene, or for standing about when there is none. */
export function reginaldPose(moment: Moment<CrowBeat> | null, poseNumber: number, hasFailed = false, talks = false): RoosterPose {
  if (!moment && talks) return changed(proud, { jaw: poseNumber % 4 < 2 ? 0.24 : 0, look: poseNumber % 30 < 18 ? 0.35 : 0 });
  if (!moment) return standing(poseNumber, hasFailed);
  const { beat, into } = moment;
  const every = (count: number) => Math.floor(poseNumber / count) % 2 === 0;
  switch (beat.id) {
    case 'gather':
      return between(proud, wound, into / 0.5);
    case 'crow': {
      const pose = between(wound, crowing, into / 0.22);
      // The beak works through the syllables, then stays open for the last one.
      return into > 0.25 && into < 0.85 && every(2) ? changed(pose, { jaw: 0.16 }) : pose;
    }
    case 'wait':
      // Still holding the note's pose, with nothing coming out. One eye opens to check.
      return changed(crowing, { jaw: 0.3, eyes: into > 0.4 ? ['shut', 'wide'] : ['shut', 'shut'] });
    case 'listen': {
      const pose = between(crowing, listening, into / 0.35);
      const look = into < 0.5 ? 0 : into < 1.1 ? -0.7 : 0.45;
      return changed(pose, { look });
    }
    case 'gatherMore':
      return between(listening, woundTight, into / 0.55);
    case 'crowLouder': {
      const pose = between(woundTight, crowingLouder, into / 0.2);
      if (into < 0.2) return pose;
      const flap = every(1) ? 0.38 : -0.38;
      return changed(pose, { raise: pose.raise + flap, jaw: into < 0.95 && every(2) ? 0.3 : pose.jaw, look: every(1) ? 0.03 : -0.03 });
    }
    case 'waitLonger':
      return changed(crowingLouder, { jaw: 0.4, raise: 0.95, eyes: into > 0.5 ? ['shut', 'wide'] : ['shut', 'shut'], look: into > 1 ? -0.3 : 0 });
    case 'sink':
      return between(changed(crowingLouder, { jaw: 0.4, raise: 0.95 }), deflated, into / 0.9);
    case 'mutter': {
      const talking = (into > 0.15 && into < 0.6) || (into > 1.1 && into < 2.1);
      return changed(deflated, { jaw: talking && every(2) ? 0.24 : 0, look: into > 0.8 ? -0.35 : 0 });
    }
  }
}

/** Between scenes he is sure of himself, or, once it has gone wrong, not. */
function standing(poseNumber: number, hasFailed: boolean): RoosterPose {
  const cycle = poseNumber % 60;
  const base = hasFailed ? deflated : proud;
  const breath = Math.sin((poseNumber / 24) * Math.PI) * 0.012;
  const glance = cycle >= 34 && cycle < 50 ? (hasFailed ? 0.5 : -0.4) : 0;
  const blink = cycle === 20 || cycle === 21;
  return changed(base, { lean: base.lean + breath, look: glance, eyes: blink ? ['shut', 'shut'] : base.eyes });
}

/** Moves the puppet's pieces into a pose, each a hair off, as if someone had touched it. */
export function setPose({ root, joints, eyes, grain }: Rooster, pose: RoosterPose, poseNumber: number): void {
  const rand = seeded(1009 + (poseNumber % 100_000) * 7919);
  rand();
  const touch = (size = 0.012) => (rand() - 0.5) * 2 * size;
  const turns: Turns = pose;

  joints.body.position.y = joints.body.userData.restY ??= joints.body.position.y;
  joints.body.position.y += turns.lift;
  joints.body.rotation.set(turns.lean + touch(0.006), touch(0.008), touch(0.006));
  joints.neck.rotation.set(turns.neck + touch(), turns.look * 0.35 + touch(), touch());
  joints.head.rotation.set(turns.head + touch(), turns.look * 0.65 + touch(), touch());
  joints.jaw.rotation.set(turns.jaw, 0, touch(0.01));
  joints.comb.rotation.set(touch(0.02), 0, turns.comb + touch(0.03));
  joints.tail.rotation.set(turns.tail + touch(0.015), touch(0.015), touch(0.01));
  for (const [side, wing, wattle] of [[1, joints.wingRight, joints.wattleRight], [-1, joints.wingLeft, joints.wattleLeft]] as const) {
    wing.rotation.set(turns.raise + touch(0.015), -side * turns.wings * 0.45, side * turns.wings + touch(0.02));
    // Wattles hang straight down however his head is turned.
    wattle.rotation.set(-(turns.lean + turns.neck + turns.head) * 0.7 + touch(0.05), 0.3 * side, 0.1 * side + touch(0.04));
  }
  for (const [i, side] of (['right', 'left'] as const).entries()) {
    for (const name of eyeCards) eyes[side][name].visible = pose.eyes[i] === name;
  }
  // The outline breathes by less than a finger's width, and the fibres jump.
  root.children[0].scale.set(1 + touch(0.004), 1 + touch(0.004), 1 + touch(0.004));
  for (const texture of grain) texture.offset.set(rand() * 0.06, rand() * 0.06);
}
