import type { Slice } from './craft';

/** Greys lean lilac, because lamplight turns cream into gold. Its eyes are never yellow, for the same reason. */
export interface OwlColors {
  back: number;
  backDark: number;
  chest: number;
  /** The marks on its chest. */
  mark: number;
  wing: number;
  wingBar: number;
  /** The flat face, and the ring of short feathers around it. */
  face: number;
  rim: number;
  eye: number;
  pupil: number;
  beak: number;
  leg: number;
  claw: number;
  /** Whatever it wears. */
  cloth: number;
}

/** Points are [side, up, forward]. The Owl faces +z with its feet on y = 0. */
export interface OwlDesign {
  id: string;
  name: string;
  motto: string;
  colors: OwlColors;
  /** From the bottom up. */
  body: Slice[];
  chest: 'bars' | 'spots' | 'streaks';
  shoulder: [number, number, number];
  head: { y: number; wide: number; high: number; deep: number };
  face: 'spectacles' | 'heart' | 'rings';
  eye: { apart: number; y: number; radius: number; pupil: number };
  /** The feathers over its eyes: tall ones are ears, short ones eyebrows. */
  tuft: { length: number; width: number; count: number; apart: number; lean: number };
  wing: { arm: number; hand: number; feather: number };
  tail: number;
  wears: 'bow' | 'napkin' | null;
}

/** The one in the game, chosen from the three on December 27, 2026. */
export const CHOSEN_OWL = 'gentleman';

/** Three ways the Owl could look. The other two may turn up as somebody else. */
export const owlDesigns: OwlDesign[] = [
  {
    id: 'gentleman',
    name: 'The Gentleman',
    motto: 'Bows before dinner.',
    // Paler than he looks by a lamp: he has to show up in a dark field.
    colors: {
      back: 0x94707f, backDark: 0x5e4660, chest: 0xd6cddd, mark: 0x6b5270, wing: 0xa67e8c, wingBar: 0x5a4560,
      face: 0xc4afc2, rim: 0x59435f, eye: 0xf3eff7, pupil: 0x17121a, beak: 0x4a4354, leg: 0xa597aa, claw: 0x2f2835, cloth: 0xe0dbe6,
    },
    body: [
      { z: -0.05, y: 0.13, w: 0.17, h: 0.17 },
      { z: -0.02, y: 0.42, w: 0.36, h: 0.32 },
      { z: 0.03, y: 0.85, w: 0.43, h: 0.36 },
      { z: 0.02, y: 1.2, w: 0.36, h: 0.3 },
      { z: 0, y: 1.42, w: 0.26, h: 0.24 },
    ],
    chest: 'bars',
    shoulder: [0.36, 1.18, 0],
    head: { y: 1.36, wide: 0.4, high: 0.35, deep: 0.33 },
    face: 'spectacles',
    eye: { apart: 0.17, y: 0.02, radius: 0.115, pupil: 0.55 },
    tuft: { length: 0.44, width: 0.13, count: 4, apart: 0.2, lean: 0.5 },
    wing: { arm: 0.72, hand: 0.5, feather: 0.86 },
    tail: 0.62,
    wears: 'bow',
  },
  {
    id: 'pale',
    name: 'The Pale One',
    motto: 'You never hear it coming.',
    colors: {
      back: 0xa79fc0, backDark: 0x716a90, chest: 0xe4e0ee, mark: 0x7b7396, wing: 0xb9b1cf, wingBar: 0x7d7599,
      face: 0xf0ecf6, rim: 0x9a7f98, eye: 0x2a2233, pupil: 0x100c15, beak: 0xb59fae, leg: 0xcfc8d8, claw: 0x4a4354, cloth: 0xffffff,
    },
    body: [
      { z: -0.1, y: 0.16, w: 0.12, h: 0.13 },
      { z: -0.05, y: 0.45, w: 0.26, h: 0.25 },
      { z: 0.02, y: 0.9, w: 0.34, h: 0.3 },
      { z: 0.03, y: 1.26, w: 0.31, h: 0.27 },
      { z: 0, y: 1.5, w: 0.22, h: 0.21 },
    ],
    chest: 'spots',
    shoulder: [0.28, 1.24, 0],
    head: { y: 1.46, wide: 0.37, high: 0.36, deep: 0.28 },
    face: 'heart',
    eye: { apart: 0.135, y: 0.03, radius: 0.068, pupil: 0.7 },
    tuft: { length: 0.13, width: 0.055, count: 2, apart: 0.12, lean: 1.0 },
    wing: { arm: 0.78, hand: 0.6, feather: 0.8 },
    tail: 0.46,
    wears: null,
  },
  {
    id: 'guest',
    name: 'The Dinner Guest',
    motto: 'Napkin on. Do sit down.',
    colors: {
      back: 0x6f7690, backDark: 0x434862, chest: 0xa9adc2, mark: 0x5a5f7c, wing: 0x757c98, wingBar: 0x40455e,
      face: 0xb4b7ca, rim: 0x4a4f69, eye: 0xe6e8ea, pupil: 0x17121a, beak: 0x8a6f72, leg: 0x9a9db2, claw: 0x353847, cloth: 0xb03038,
    },
    body: [
      { z: -0.02, y: 0.12, w: 0.28, h: 0.26 },
      { z: 0, y: 0.38, w: 0.48, h: 0.42 },
      { z: 0.02, y: 0.76, w: 0.52, h: 0.45 },
      { z: 0.02, y: 1.08, w: 0.42, h: 0.37 },
      { z: 0, y: 1.28, w: 0.3, h: 0.28 },
    ],
    chest: 'streaks',
    shoulder: [0.42, 1.02, 0],
    head: { y: 1.28, wide: 0.52, high: 0.43, deep: 0.37 },
    face: 'rings',
    eye: { apart: 0.165, y: 0.03, radius: 0.085, pupil: 0.5 },
    tuft: { length: 0.17, width: 0.07, count: 3, apart: 0.1, lean: 0.9 },
    wing: { arm: 0.76, hand: 0.5, feather: 0.84 },
    tail: 0.5,
    wears: 'napkin',
  },
];
