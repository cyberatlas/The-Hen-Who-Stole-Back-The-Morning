import type { GuestName } from '../rooms/hill/layout';
import type { CardText } from './performance';

export interface HillCard extends CardText {
  by: GuestName | 'wick';
}

/** For the rough try of the Hill. All of these are drafts. */
export const hillLines = {
  cold: [{ by: 'wick', lines: ['It’s stone cold.'] }],
  out: [{ by: 'wick', lines: ['That was the light.', 'I’m fine. I’m fine.'] }],
  /** In the order they come. */
  arrivals: [
    [{ by: 'dot', lines: ['We were just passing.'] }, { by: 'fern', lines: ['Up a hill.', 'In the dark.'] }],
    [{ by: 'soot', lines: ['I’m not here.', 'I’m a rock.'] }],
    [{ by: 'reginald', lines: ['Shall I crow?'] }, { by: 'dot', lines: ['No.'] }],
    [{ by: 'june', lines: ['Tell me if it’s good news.', 'I’ll lie down first.'] }, { by: 'pockets', lines: ['I brought back everyone’s things.', 'Most things.'] }],
    [{ by: 'brant', lines: ['Sitting. On a hill.', 'There’s a form for that.'] }, { by: 'owl', lines: ['Good evening, everyone.', 'I have eaten.'] }],
    [{ by: 'tallow', lines: ['One.'] }, { by: 'tallow', lines: ['That’s all of them.', 'I counted.'] }],
  ],
  after: [{ by: 'soot', lines: ['Dinner.'] }],
} satisfies Record<string, HillCard[] | HillCard[][]>;
