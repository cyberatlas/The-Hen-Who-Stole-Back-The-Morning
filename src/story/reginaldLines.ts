import type { CardText } from './performance';

/** What Reginald has to say when Maude pecks at his stage. It is always about Reginald. */
export const reginaldLines = {
  chats: [
    [{ lines: ['I’m resting my voice.', 'It’s had a difficult night.'] }],
    [{ lines: ['I didn’t miss the sun.', 'The sun missed me.'] }],
    [{ lines: ['Please don’t peck the stage.', 'It’s vintage.'] }],
  ],
  /** After those he can be talked into anything. */
  encore: [{ lines: ['Oh, if you insist.', 'Stand back.'] }],
  lampLit: [{ lines: ['You lit a lamp?', 'I’d warmed up the dark for you.'] }],
} as const satisfies { chats: readonly (readonly CardText[])[]; encore: readonly CardText[]; lampLit: readonly CardText[] };
