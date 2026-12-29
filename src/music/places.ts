import { barnGroove } from './barnGroove';
import { afterDark, handprints, porchLight, snowBoots, tiptoe, windingDown } from './songbook';
import type { Tune } from './tunes';

/** Parts of the game with music of their own. `porch` is outside once the porch lamp is lit, and `stubble` is Chapter 2's field. */
export type Place = 'coop' | 'yard' | 'porch' | 'stubble';

/** The tune each place plays. Those of the farm were chosen by ear. */
export const tunes: Record<Place, Tune> = { coop: barnGroove, yard: afterDark, porch: porchLight, stubble: tiptoe };

const farm: Place[] = ['coop', 'yard', 'porch'];
/** The places she can walk to from each one, whose tunes the band keeps ready. */
export const nearby: Record<Place, Place[]> = { coop: farm, yard: farm, porch: farm, stubble: ['stubble'] };

/** Every song the player can pick, in the order the music tag goes through them. */
export const songs: Tune[] = [barnGroove, afterDark, porchLight, tiptoe, snowBoots, windingDown, handprints];
