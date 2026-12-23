import type { Ground } from '../../core/collide';
import { layout } from './layout';

/** What is solid in the coop, worked out from where the furniture stands. */
export function coopGround(): Ground {
  const { floor, roosts, nestBoxes, nest, reginald } = layout;
  const half = floor / 2;
  const boxes = (nestBoxes.count * nestBoxes.width) / 2;
  return {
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
      { kind: 'circle', x: nest.position[0], z: nest.position[2], radius: nest.radius },
      { kind: 'circle', x: reginald.position[0], z: reginald.position[2], radius: reginald.reel.radius },
    ],
  };
}
