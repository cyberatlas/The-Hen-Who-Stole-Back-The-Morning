import type { Ground, Solid } from '../../core/collide';
import { layout } from './layout';

/** What is solid in the coop, worked out from where the furniture stands. */
export function coopGround(): Ground {
  const { floor, roosts, nestBoxes, oldNest, nest, seat, reginald, crate, pail, doorknob } = layout;
  const half = floor / 2;
  // Each box by itself, so that Maude can get into the one that was hers. They face into the room, so the row runs along z.
  const boxes = Array.from({ length: nestBoxes.count }, (_, i): Extract<Solid, { kind: 'box' }> => {
    const from = nestBoxes.position[2] + (nestBoxes.count / 2 - i - 1) * nestBoxes.width;
    return { kind: 'box', minX: -half, maxX: nestBoxes.position[0] + nestBoxes.depth, minZ: from, maxZ: from + nestBoxes.width };
  });
  const old = boxes[nestBoxes.hers];
  const circle = ({ position, radius }: { position: [number, number, number]; radius: number }): Solid =>
    ({ kind: 'circle', x: position[0], z: position[2], radius });
  const crateSides: Solid = {
    kind: 'box',
    minX: crate.position[0] - crate.width / 2, maxX: crate.position[0] + crate.width / 2,
    minZ: crate.position[2] - crate.depth / 2, maxZ: crate.position[2] + crate.depth / 2,
  };
  const [nestEdge, pailSide, knobSide] = [circle(nest), circle(pail), circle(doorknob)];
  const small = { halfWidth: 0, halfDepth: 0 };
  return {
    // The crate and the pail are hollow, so they sound like the porch. The roosts are for the day she can flutter, and nobody stands on Reginald.
    perches: [
      { name: 'potato', x: nest.position[0], z: nest.position[2], height: seat.standing, sitting: seat.sitting, top: small, surface: 'straw', solid: nestEdge },
      { name: 'doorknob', x: doorknob.position[0], z: doorknob.position[2], height: doorknob.height, sitting: doorknob.height - 0.1, top: small, surface: 'boards', solid: knobSide },
      {
        name: 'crate', x: crate.position[0], z: crate.position[2], height: crate.height, surface: 'porch', solid: crateSides,
        top: { halfWidth: crate.width / 2 - 0.2, halfDepth: crate.depth / 2 - 0.2 },
      },
      { name: 'pail', x: pail.position[0], z: pail.position[2], height: pail.height, top: small, surface: 'porch', solid: pailSide },
      {
        name: 'oldNest', x: nestBoxes.position[0] + oldNest.out, z: (old.minZ + old.maxZ) / 2, height: oldNest.standing, sitting: oldNest.sitting,
        top: small, facesOut: Math.PI / 2, surface: 'straw', solid: old,
      },
    ],
    bounds: { minX: -half, maxX: half, minZ: -half, maxZ: half },
    solids: [
      {
        kind: 'box',
        minX: roosts.position[0] - roosts.width / 2, maxX: roosts.position[0] + roosts.width / 2,
        minZ: -half, maxZ: roosts.position[2] + roosts.poles[0].out + 0.1,
      },
      ...boxes,
      nestEdge, crateSides, pailSide, knobSide,
      { kind: 'circle', x: reginald.position[0], z: reginald.position[2], radius: reginald.reel.radius },
    ],
  };
}
