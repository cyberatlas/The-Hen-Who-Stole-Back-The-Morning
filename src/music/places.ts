import { barnGroove } from './barnGroove';
import { afterDark, porchLight } from './songbook';
import type { Tune } from './tunes';

/** Parts of the game with music of their own. `porch` is outside once the porch lamp is lit. */
export type Place = 'coop' | 'yard' | 'porch';

/** The tune each place plays. All chosen by ear. */
export const tunes: Record<Place, Tune> = { coop: barnGroove, yard: afterDark, porch: porchLight };
