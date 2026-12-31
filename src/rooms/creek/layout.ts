import type { Perch, Solid, Spot } from '../../core/collide';

/** The frozen creek, in rough. Maude starts at 0, 0 and crosses it towards -z. */

export interface Edges {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Snow she can stand on. Everything between is ice, and the ice is closed. */
export interface Land {
  name: 'bank' | 'lodge' | 'duck house' | 'far bank';
  edges: Edges;
  /** Where the Colonel sets her down again. */
  safe: Spot;
  /** Where he stands meanwhile, within reach of a peck. */
  goose: Spot;
}

export const ICE = 0;
export const SNOW = 0.2;
export const start = { x: 0.6, z: 0.4, heading: Math.PI };

export const lands: Land[] = [
  { name: 'bank', edges: { minX: -4.6, maxX: 4.6, minZ: -2.2, maxZ: 1.8 }, safe: { x: 0.6, z: -0.6 }, goose: { x: 2.7, z: -2.9 } },
  { name: 'lodge', edges: { minX: -1.5, maxX: 2.2, minZ: -9, maxZ: -6.2 }, safe: { x: -0.6, z: -7.3 }, goose: { x: 2.95, z: -7.4 } },
  { name: 'duck house', edges: { minX: -4.7, maxX: -1.2, minZ: -16, maxZ: -13 }, safe: { x: -2.4, z: -13.7 }, goose: { x: -0.5, z: -14.3 } },
  { name: 'far bank', edges: { minX: -4.6, maxX: 4.6, minZ: -25, maxZ: -21 }, safe: { x: 0, z: -22 }, goose: { x: 1.6, z: -20.3 } },
];

/** Where he turns on his way from one place to the next, to keep clear of the boat. */
export const goosePath: Record<Land['name'], Spot[]> = {
  bank: [], lodge: [], 'duck house': [{ x: 2.9, z: -13.6 }], 'far bank': [],
};

const inside = ({ minX, maxX, minZ, maxZ }: Edges, { x, z }: Spot, more = 0) => x > minX - more && x < maxX + more && z > minZ - more && z < maxZ + more;

export function landAt(spot: Spot, more = 0): Land | null {
  return lands.find(({ edges }) => inside(edges, spot, more)) ?? null;
}

export const heightAt = (spot: Spot) => (landAt(spot) ? SNOW : ICE);

/** A rowing boat, frozen in at an angle. A lantern bounces off it. */
export const boat = { x: 0.2, z: -11.5, long: 2.9, wide: 0.9, turn: 0.46 };
/** Reeds, which stop a lantern as snow does. They grow where the short way to the duck house would be. */
export const reeds = [{ x: -1.5, z: -10.8, radius: 0.55 }, { x: -2.35, z: -10.6, radius: 0.5 }];
/** Somebody dropped it here once. */
export const under: Spot = { x: -1.6, z: -18.4 };
/** The snow along both sides of the picture. */
export const SIDES = 5.8;

const post = (x: number, z: number, radius: number): Solid => ({ kind: 'circle', x, z, radius });
const perch = (name: string, x: number, z: number, height: number, radius: number, more: Partial<Perch>): Perch => ({
  name, x, z, height, top: { halfWidth: radius * 0.6, halfDepth: radius * 0.6 }, surface: 'boards', solid: post(x, z, radius), ...more,
});

/** Each place has a way up to somewhere high enough to flutter from. */
export const perches: Perch[] = [
  perch('willow knee', -2.75, -0.35, 0.5, 0.34, {}),
  perch('willow bough', -2.3, -1.4, 0.95, 0.3, { least: 0.45 }),
  perch('willow fork', -1.7, -2.45, 1.45, 0.3, { least: 0.9, high: true }),
  perch('lodge sticks', 0.95, -7.7, 0.55, 0.42, { surface: 'straw' }),
  perch('lodge top', 0.3, -8.5, 1.15, 0.42, { surface: 'straw', least: 0.5, high: true }),
  perch('duck house step', -3.5, -14.3, 0.55, 0.36, {}),
  perch('duck house roof', -3, -15.4, 1.35, 0.5, { least: 0.5, high: true }),
];
