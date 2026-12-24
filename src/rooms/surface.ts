import type { Spot } from '../core/collide';
import type { Surface } from '../footsteps/styles';
import { layout } from './coop/layout';
import { footing, snowTop } from './yard/ground';
import { farm } from './yard/layout';

/** What lies under a spot in the game: what a foot landing there sounds like, and whether it leaves a print. */
export function surfaceAt({ x, z }: Spot): Surface {
  const [doorX, , doorZ] = layout.door.position;
  if (z >= doorZ) return layout.strewn.some(({ at, radius }) => Math.hypot(x - at[0], z - at[1]) < radius) ? 'straw' : 'boards';
  const out = { x: x - doorX, z: z - doorZ };
  // Old boards out in the cold, on the coop's step as on the porch.
  return out.z < -farm.step.depth && footing(out) < snowTop(out.x, out.z) ? 'snow' : 'porch';
}
