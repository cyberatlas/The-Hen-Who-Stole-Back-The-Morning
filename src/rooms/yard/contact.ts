import * as THREE from 'three/webgpu';
import { placedAt } from '../../core/collide';
import { palette } from '../../light/palette';
import { snowTop } from './ground';
import { errand, farm, type FarPlace } from './layout';

/** Something standing on the snow: a rectangle, turned, and how far its shadow fades out around it. */
interface Footing {
  at: FarPlace;
  turn?: number;
  halfWidth: number;
  halfDepth: number;
  fade: number;
  /** How dark it is underneath, up to 1. */
  dark: number;
}

function footings(): Footing[] {
  const { house, woodpile, truck, barn, fence, trees, scarecrow } = farm;
  /** Part of something bigger, in that thing's own measurements. */
  const part = (whole: { at: FarPlace; turn: number }, x: number, z: number): { at: FarPlace; turn: number } => {
    const spot = placedAt({ x, z }, { x: whole.at[0], z: whole.at[1] }, whole.turn);
    return { at: [spot.x, spot.z], turn: whole.turn };
  };
  const { porch, wide, deep } = house;
  const small = { halfWidth: 0.05, halfDepth: 0.05, fade: 0.34, dark: 0.75 };
  return [
    { ...part(house, 0, (porch.deep - deep) / 2), halfWidth: wide / 2, halfDepth: (deep + porch.deep) / 2, fade: 1.05, dark: 0.92 },
    { ...part(house, 0, (porch.deep + porch.step.out) / 2), halfWidth: porch.step.width / 2, halfDepth: (porch.step.out - porch.deep) / 2, fade: 0.55, dark: 0.85 },
    { ...woodpile, halfWidth: woodpile.halfWidth - 0.1, halfDepth: woodpile.halfDepth - 0.05, fade: 0.75, dark: 0.95 },
    // Faint under all of the truck, and dark where each wheel stands.
    { ...truck, halfWidth: truck.halfWidth - 0.05, halfDepth: truck.halfDepth - 0.1, fade: 0.8, dark: 0.85 },
    ...[-1.42, 1.5].flatMap((x) => [-0.7, 0.7].map((z) => ({ ...part(truck, x, z), halfWidth: 0.16, halfDepth: 0.1, fade: 0.42, dark: 0.9 }))),
    { at: errand.waterer.at, halfWidth: 0.2, halfDepth: 0.2, fade: 0.4, dark: 0.85 },
    { at: errand.oddments.pumpkin.at, halfWidth: 0.16, halfDepth: 0.16, fade: 0.36, dark: 0.9 },
    { at: errand.oddments.tire.at, halfWidth: 0.36, halfDepth: 0.36, fade: 0.3, dark: 0.9 },
    { at: errand.oddments.log.at, halfWidth: 0.12, halfDepth: errand.oddments.log.long / 2 - 0.05, fade: 0.34, dark: 0.9 },
    ...[-1, 1].map((side): Footing => ({ ...small, ...part({ at: errand.washing.at, turn: errand.washing.turn }, side * errand.washing.halfWidth, 0) })),
    { ...part(barn, 0, -3.5), halfWidth: 3.2, halfDepth: 3.5, fade: 1, dark: 0.8 },
    ...fence.runs.flatMap(([from, to]) => {
      const gaps = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / fence.gap);
      return Array.from({ length: gaps + 1 }, (_, i): Footing => ({ ...small, at: [from[0] + ((to[0] - from[0]) * i) / gaps, from[1] + ((to[1] - from[1]) * i) / gaps] }));
    }),
    ...[scarecrow, ...trees].map(({ at }): Footing => ({ ...small, at, fade: 0.45 })),
  ];
}

/**
 * Soft dark patches where things touch the snow, so nothing seems to float. Painted on,
 * because only the main lamp casts real shadows. One mesh, to spare the iPad.
 */
export function contactShadows(): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const ink = new THREE.Color(palette.inkBlue);
  for (const { at, turn = 0, halfWidth, halfDepth, fade, dark } of footings()) {
    // Close lines where the shadow fades, and a few across the middle to follow the ground.
    const lines = (half: number): number[] => {
      const out = [1, 0.8, 0.6, 0.4, 0.2, 0].map((share) => half + fade * share);
      const middle = Math.max(1, Math.round(half / 0.5));
      const inside = Array.from({ length: middle * 2 - 1 }, (_, i) => half * ((i + 1) / middle - 1));
      return [...out.map((line) => -line), ...inside, ...out.reverse()];
    };
    const [across, along] = [lines(halfWidth), lines(halfDepth)];
    const first = positions.length / 3;
    along.forEach((z, row) => across.forEach((x, column) => {
      const spot = placedAt({ x, z }, { x: at[0], z: at[1] }, turn);
      positions.push(spot.x, snowTop(spot.x, spot.z) + 0.014, spot.z);
      const out = Math.hypot(Math.max(0, Math.abs(x) - halfWidth), Math.max(0, Math.abs(z) - halfDepth)) / fade;
      colors.push(ink.r, ink.g, ink.b, dark * Math.max(0, 1 - out) ** 1.4);
      if (row === 0 || column === 0) return;
      const corner = first + row * across.length + column;
      const [left, above] = [corner - 1, corner - across.length];
      index.push(above - 1, left, corner, above - 1, corner, above);
    }));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  shape.setIndex(index);
  return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}
