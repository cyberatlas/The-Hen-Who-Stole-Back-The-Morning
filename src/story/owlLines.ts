import type { CardText } from './performance';

/** What the Owl says. It never explains its rule, but it does complain when the light keeps still. */
export const owlLines = {
  hello: { lines: ['Good evening, little light.', 'Do keep moving.'] },
  /** One after another, each time it flies over a light that keeps still. */
  star: [
    { lines: ['Oh.', 'Only a star.'] },
    { lines: ['Another star.', 'They sit very low tonight.'] },
    { lines: ['I could have sworn', 'that star clucked.'] },
    { lines: ['A star with feet.', 'I must be tired.'] },
  ],
  /** She has gone behind a bundle. */
  lost: { lines: ['Now where', 'did that one go?'] },
  again: { lines: ['One moment.', 'I shall just look again.'] },
  caught: [
    { lines: ['I do beg your pardon.', 'You moved.'] },
    { lines: ['So sorry.', 'It was only a few feathers.'] },
    { lines: ['Nothing personal.', 'You twinkle so nicely.'] },
  ],
  /** From its branch, when she has come to the scarecrow. What would stop it, and not how to do it. */
  hours: [
    { lines: ['Don’t mind me. I work nights.', 'I only stop when it gets light.'] },
    { lines: ['Still dark. Lovely.', 'One ray and I’d be in bed.'] },
  ],
  /** She pecks at a tin with no light on it. */
  tins: { lines: ['Rattle away. A pie tin', 'is nothing without a light.'] },
  cold: [{ lines: ['You had gone quite cold.', 'I fetched you some straw.'] }],
  across: { lines: ['That star has walked', 'all the way to the scarecrow.'] },
} satisfies Record<string, CardText | CardText[]>;
