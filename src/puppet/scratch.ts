import type { Posture } from './broody';

/** Extra turns for one leg: at the hip, at the ankle, and how far the toes point up. Forward is negative. */
export interface Kick {
  hip: number;
  ankle: number;
  toes: number;
}

export interface ScratchFrame {
  right: Kick | null;
  left: Kick | null;
  posture: Partial<Posture>;
  /** How far her head turns to see. */
  yaw: number;
}

/** Reach out, claws down, sweep, and a flick at the end. */
const KICK: Kick[] = [
  { hip: -0.62, ankle: 0.35, toes: -0.3 },
  { hip: -0.42, ankle: 0, toes: 0 },
  { hip: 0.34, ankle: 0.1, toes: 0.2 },
  { hip: 0.72, ankle: 0.75, toes: 0.5 },
];
/** The pose of a kick in which the snow flies. */
const SWEEPS = 2;
/** Three kicks, the way a hen does it, and then a good look at what turned up. */
const FEET = ['right', 'left', 'right'] as const;
const LOOK: { neck: number; head: number; yaw: number; roll: number }[] = [
  { neck: 0.3, head: 0.12, yaw: 0, roll: 0 },
  { neck: 0.46, head: 0.2, yaw: 0.55, roll: 0.06 },
  { neck: 0.46, head: 0.2, yaw: 0.55, roll: 0.06 },
  { neck: 0.46, head: 0.2, yaw: -0.55, roll: -0.06 },
  { neck: 0.2, head: 0.05, yaw: -0.2, roll: 0 },
];
const KICKING = KICK.length * FEET.length;
const BOUT = KICKING + LOOK.length;

/** The foot that throws the snow in this pose, or null. `step` counts poses since she began. */
export function sweeps(step: number): 'right' | 'left' | null {
  const at = step % BOUT;
  return at < KICKING && at % KICK.length === SWEEPS ? FEET[Math.floor(at / KICK.length)] : null;
}

/** True where she can stop without a leg in the air. */
export function mayStop(step: number): boolean {
  const at = step % BOUT;
  return step > 0 && (at >= KICKING || at % KICK.length === 0);
}

export function scratchFrame(step: number, carrying: boolean): ScratchFrame {
  const at = step % BOUT;
  if (at < KICKING) {
    const foot = FEET[Math.floor(at / KICK.length)];
    const kick = KICK[at % KICK.length];
    // She rocks onto the other foot, and leans in with her head up.
    const roll = foot === 'right' ? 0.13 : -0.13;
    const thrown = at % KICK.length >= SWEEPS;
    // What she carries has to clear the edge of the hollow she stands in.
    const [lean, up] = carrying ? [0.5, 0.34] : [1, 0];
    return {
      right: foot === 'right' ? kick : null,
      left: foot === 'left' ? kick : null,
      posture: { body: (thrown ? 0.26 : 0.14) * lean, neck: (thrown ? -0.02 : -0.1) - up, head: (thrown ? -0.16 : -0.04) + up * 0.7, roll, wings: 0.12, tail: thrown ? 0.12 : 0 },
      yaw: 0,
    };
  }
  const { neck, head, yaw, roll } = LOOK[at - KICKING];
  // With something in her beak she can't put her head down, so she only peers past it.
  const posture = carrying ? { body: 0.04, neck: -0.24, head: 0.2, roll } : { body: 0.3, neck, head, roll };
  return { right: null, left: null, posture, yaw: yaw * (carrying ? 0.6 : 1) };
}
