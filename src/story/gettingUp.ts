import type { Beat } from './performance';

export type RiseBeat = 'stare' | 'dark' | 'potato' | 'gather' | 'stand' | 'leap' | 'shake' | 'lookBack';

/** The flock decides to wait. Maude doesn't. */
export const gettingUp: Beat<RiseBeat>[] = [
  // At Reginald, who is no help.
  { id: 'stare', seconds: 0.65 },
  // Out at the night.
  { id: 'dark', seconds: 0.65 },
  // Down at the potato, which will have to manage.
  { id: 'potato', seconds: 0.6 },
  { id: 'gather', seconds: 0.5 },
  { id: 'stand', seconds: 0.5 },
  { id: 'leap', seconds: 0.6 },
  // From here on the player can walk off at any time.
  { id: 'shake', seconds: 0.8 },
  { id: 'lookBack', seconds: 1.2 },
];
