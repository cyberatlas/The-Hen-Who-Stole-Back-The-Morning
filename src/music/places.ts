import { barnGroove } from './barnGroove';
import { afterDark, porchLight, snowBoots, tiptoe } from './songbook';
import type { Tune } from './tunes';

/** Parts of the game with music of their own. `porch` is outside once the porch lamp is lit. */
export type Place = 'coop' | 'yard' | 'porch';

/** The tunes that could play in each place. The first one does, until another is chosen by ear. */
export const choices: Record<Place, Tune[]> = {
  coop: [barnGroove],
  yard: [tiptoe, afterDark, snowBoots],
  porch: [porchLight],
};
