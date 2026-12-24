import { barnGroove } from './barnGroove';
import { afterDark, handprints, porchLight, snowBoots, tiptoe, windingDown } from './songbook';
import type { Tune } from './tunes';

/** Parts of the game with music of their own. `porch` is outside once the porch lamp is lit. */
export type Place = 'coop' | 'yard' | 'porch';

/** The tune each place plays. All chosen by ear. */
export const tunes: Record<Place, Tune> = { coop: barnGroove, yard: afterDark, porch: porchLight };

/** Every song the player can pick, in the order the music tag goes through them. */
export const songs: Tune[] = [barnGroove, afterDark, porchLight, tiptoe, snowBoots, windingDown, handprints];
