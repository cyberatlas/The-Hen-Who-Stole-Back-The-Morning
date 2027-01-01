import type { Spot } from '../../core/collide';
import type { MorningName } from '../../story/mornings';
import { farm } from '../yard/layout';

/** Where an egg is hidden. */
export interface HidingPlace {
  name: MorningName;
  /** In the yard from the middle of the doorway, in the field from the fence. */
  at: Spot;
  /** How far its foot is above the snow. */
  up: number;
  /** Which way it leans. */
  lean: number;
  /** Stuck in the snow, with only its top showing, until she scratches it out. */
  buried?: true;
  /** It lies in something that is solid already, and that she can hop onto. */
  inside?: true;
  /** It lies in a nest that has blown down. */
  nest?: true;
}

export const places: Record<'yard' | 'field', HidingPlace[]> = {
  yard: [
    // In the hole of the tire, where it looks like nothing much from the path.
    { name: 'soot', at: { x: 1.8, z: -18.1 }, up: 0.1, lean: 0.3, inside: true },
    // Past the log, in the corner by the fence, where no errand goes.
    { name: 'reginald', at: { x: farm.fence.runs[0][0][0] + 1.15, z: -16.9 }, up: 0, lean: -0.16, buried: true },
  ],
  field: [
    // Behind the second bundle of corn: out of the Owl's sight, and out of the player's until she is past it.
    { name: 'owl', at: { x: 3.45, z: -22.35 }, up: 0.03, lean: 0.2 },
    // Beyond the scarecrow and away from the prints.
    { name: 'scarecrow', at: { x: -4.4, z: -66.4 }, up: 0.07, lean: -0.3, nest: true },
  ],
};
