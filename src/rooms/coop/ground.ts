import type { Ground, Solid } from '../../core/collide';
import { layout } from './layout';

/** What is solid in the coop, worked out from where the furniture stands. */
export function coopGround(): Ground {
  const { floor, roosts, nestBoxes, nest, seat, reginald, crate, pail, doorknob } = layout;
  const half = floor / 2;
  const boxes = (nestBoxes.count * nestBoxes.width) / 2;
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
    ],
    bounds: { minX: -half, maxX: half, minZ: -half, maxZ: half },
    solids: [
      {
        kind: 'box',
        minX: roosts.position[0] - roosts.width / 2, maxX: roosts.position[0] + roosts.width / 2,
        minZ: -half, maxZ: roosts.position[2] + roosts.poles[0].out + 0.1,
      },
      {
        // Turned to face into the room, so its width runs along z.
        kind: 'box',
        minX: -half, maxX: nestBoxes.position[0] + nestBoxes.depth,
        minZ: nestBoxes.position[2] - boxes, maxZ: nestBoxes.position[2] + boxes,
      },
      nestEdge, crateSides, pailSide, knobSide,
      { kind: 'circle', x: reginald.position[0], z: reginald.position[2], radius: reginald.reel.radius },
    ],
  };
}
