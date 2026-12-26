import type { CardText } from './performance';

/** What Soot has to say. He is a retired barn cat, and never explains more than he has to. */
export const sootLines = {
  /** The first time she comes near. */
  greeting: [
    { lines: ['These are my steps.', 'I’m keeping them cold.'] },
    { lines: ['That truck had a warm hood once.', 'Best seat on the farm.'] },
  ],
  steps: [{ lines: ['I’d move for a warm hood.', 'I’m not proud.'] }],
  stepsWithLantern: [{ lines: ['Nice warm lantern, that.', 'It’s my poor truck that’s cold.'] }],
  stepsWithOil: [{ lines: ['Oil, for the lamp behind me.', 'What a pity I’m sitting here.'] }],
  /** The hood is warm, and he can tell from across the yard. */
  smellsIt: [{ lines: ['Hm. Warm truck.'] }],
  settled: [{ lines: ['Oh, that’s the stuff.', 'The steps are all yours.'] }],
  oil: [{ lines: ['Oil’s behind the woodpile.', 'You didn’t hear it from me.'] }],
  lamp: [{ lines: ['Oil first, then a light.', 'I’ve watched it done.'] }],
  /** She has pecked at the other end of the truck. */
  truck: [{ lines: ['Do come in.', 'It’s my chair, not a drum.'] }],
  dinner: [{ lines: ['It isn’t dinnertime.', 'Not until it’s morning.'] }],
  prints: [{ lines: ['Somebody’s been by.', 'Small hands. No manners.'] }],
} as const satisfies Record<string, readonly CardText[]>;

export type SootTopic = keyof typeof sootLines;
