import type { CardText } from './performance';

/** What is said at the frozen ditch. Wick minds the lantern there, and the Owl minds lanterns that move. */
export const ditchLines = {
  /** The first time she brings the lantern near the ice. */
  arrive: [{ lines: ['The Owl comes for lights that move.', 'I’d like to stop moving.'] }],
  /** The lantern stands, and the light has gone in. */
  minding: [{ lines: ['Ooh. It’s gone in the ice!'] }, { lines: ['You go on. I’ll mind the lamp.', 'Somebody has to sit in the warm.'] }],
  /** She pecks at the dark ice, or stands about on it, without the lantern. */
  dark: [{ lines: ['Dark in there, isn’t it?', 'It could do with a lamp.'] }],
  /** It stands somewhere with no ice to shine into. */
  nowhere: [{ lines: ['Lovely spot. Bit dull.', 'It was shinier by the ice.'] }],
  /** Stopped at the first drift for a good while. What is wanted, and not how. */
  snow: [{ lines: ['It stops where the snow starts.', 'Light can’t dig. No feet.'] }],
} as const satisfies Record<string, readonly CardText[]>;
export type DitchTopic = keyof typeof ditchLines;

/** From above, as she sets out across the middle with a light in her beak. */
export const warning: CardText = { lines: ['Oh, a light. And it’s coming', 'this way. How thoughtful.'] };
/** While it carries her back from there, where standing still is not enough. One each time. */
export const openLines: CardText[] = [
  { lines: ['So sorry. But no star', 'hangs from a beak.'] },
  { lines: ['The beak again.', 'We did discuss this.'] },
  { lines: ['A light on the ground', 'is only another star.'] },
];
/** The Owl, with a light on its branch at last. */
export const bedtime: CardText[] = [{ lines: ['Good gracious.', 'Is that the time?'] }, { lines: ['I was about to eat', 'somebody. Never m…'] }];
