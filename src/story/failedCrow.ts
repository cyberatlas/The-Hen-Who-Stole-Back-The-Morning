import type { Beat } from './performance';

export type CrowBeat =
  | 'gather' | 'crow' | 'wait' | 'listen'
  | 'gatherMore' | 'crowLouder' | 'waitLonger' | 'sink' | 'mutter';

/** Reginald crows at the dark. Nothing happens. He crows again, louder. */
export const failedCrow: Beat<CrowBeat>[] = [
  { id: 'gather', seconds: 0.9 },
  { id: 'crow', seconds: 1.7, card: { lines: ['Cock-a-doodle-doo!'] } },
  // Nothing happens. The pause is the joke, so it needs its full length.
  { id: 'wait', seconds: 1.0 },
  { id: 'listen', seconds: 1.7 },
  { id: 'gatherMore', seconds: 1.0 },
  { id: 'crowLouder', seconds: 2.6, card: { lines: ['COCK-A-DOODLE-DOO!'], loud: true } },
  { id: 'waitLonger', seconds: 1.5 },
  { id: 'sink', seconds: 1.1 },
  { id: 'mutter', seconds: 3.4, card: { lines: ['That’s odd.', 'It worked yesterday.'] } },
];
