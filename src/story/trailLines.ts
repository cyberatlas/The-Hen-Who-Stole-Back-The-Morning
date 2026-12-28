import type { CardText } from './performance';

/** What is said about the trail, and on the way out of the field. */
export const trailLines = {
  /** She has stood about where the trail stops. What is wanted, and not how. */
  first: [{ lines: ['It stops. The wind’s been over it.', 'It can’t have just stopped.'] }],
  bank: [{ lines: ['It goes in there.', 'And then it doesn’t come out.'] }],
  second: [{ lines: ['Buried again.', 'There’s a bit of a glint, though.'] }],
  /** She pecks at the big lantern in front of the scarecrow. */
  stuck: [{ lines: ['That one’s frozen in.', 'We’ve got our own.'] }],
  /** The Owl sleeps, and he has flown over to tell her. */
  asleep: [{ lines: ['Is it asleep? It’s asleep.', 'It’s very dark over here.'] }, { lines: ['I left the lamp. By the ice.', 'Nobody eats a lamp. Do they?'] }],
  /** Later, if she still hasn't gone. */
  lamp: [{ lines: ['The lamp’s still by the ice.', 'All on its own.'] }],
  /** After the Owl has been nice. */
  friend: [{ lines: ['It was polite before, too.', 'I’m staying in the lamp.'] }],
} as const satisfies Record<string, readonly CardText[]>;
export type TrailTopic = keyof typeof trailLines;

/** The Owl wakes as she leaves. From here on it is a friend. */
export const goodbye: CardText[] = [{ lines: ['That was a lamp.', 'Best sleep since autumn.'] }, { lines: ['I shan’t eat you tonight.'] }];

/** Somebody on the other side of the creek, who can't be seen yet. */
export const paperwork: CardText[] = [{ lines: ['Halt! Who goes there,', 'and in how many copies?'] }, { lines: ['No form, no crossing.', 'No crossing form, no form.'] }];

/** At the creek without her lantern. */
export const NEEDS_LIGHT = 'It’s dark that way. She’ll want her lantern.';
