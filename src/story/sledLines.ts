import type { Kind } from '../rooms/sledding/course';
import type { CardText } from './performance';

export interface SledCard extends CardText {
  by: 'pearl' | 'reginald';
}

/** What is said on the slope. Pearl has been waiting there for a while. */
export const sledLines = {
  aboard: [{ by: 'pearl', lines: ['Oh, lovely.', 'Is this the queue?'] }],
  overboard: [{ by: 'pearl', lines: ['This must be', 'my stop, dear.'] }],
} as const satisfies Record<string, readonly SledCard[]>;

/** Reginald's verdict at the bottom, by how much she has brought. The first that fits. */
const verdicts: { upTo: number; card: SledCard }[] = [
  { upTo: 0, card: { by: 'reginald', lines: ['Nothing at all.', 'And so fast.'] } },
  { upTo: 5, card: { by: 'reginald', lines: ['That’s mine.', 'So is that.'] } },
  { upTo: 11, card: { by: 'reginald', lines: ['I’d have brought more.', 'I was busy.'] } },
  { upTo: 17, card: { by: 'reginald', lines: ['So that’s where', 'the teapot went.'] } },
  { upTo: Infinity, card: { by: 'reginald', lines: ['You’ve left us', 'the snow, I see.'] } },
];
export function verdict(kinds: readonly Kind[]): readonly SledCard[] {
  const { card } = verdicts.find(({ upTo }) => kinds.length <= upTo)!;
  // Only if it is there to be seen.
  return card.lines.some((line) => line.includes('teapot')) && !kinds.includes('teapot') ? [verdicts[2].card] : [card];
}

const names: Record<Kind, [one: string, more: string]> = {
  potato: ['a potato', 'potatoes'], boot: ['a boot', 'boots'], cabbage: ['a cabbage', 'cabbages'], doorknob: ['a doorknob', 'doorknobs'],
  bucket: ['a bucket', 'buckets'], sock: ['a sock', 'socks'], pumpkin: ['a pumpkin', 'pumpkins'], snowman: ['most of a snowman', 'snowmen'],
  teapot: ['a teapot', 'teapots'], reel: ['a cotton reel', 'cotton reels'], pearl: ['Auntie Pearl', 'Aunties'], pie: ['a pie', 'pies'],
  tire: ['a tire', 'tires'], book: ['a book', 'books'],
};
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen'];

export const howMany = (count: number): string => `${WORDS[count] ?? count} thing${count === 1 ? '' : 's'}`;

/** What she has brought, in words, with Pearl last because she would want to be mentioned. */
export function inventory(kinds: readonly Kind[]): string {
  if (kinds.length === 0) return 'Only a hen.';
  const each = new Map<Kind, number>();
  for (const kind of kinds) each.set(kind, (each.get(kind) ?? 0) + 1);
  const parts = [...each].sort(([a], [b]) => Number(a === 'pearl') - Number(b === 'pearl')).map(([kind, count]) => (count === 1 ? names[kind][0] : `${WORDS[count].toLowerCase()} ${names[kind][1]}`));
  const last = parts.pop()!;
  const list = parts.length ? `${parts.join(', ')} and ${last}` : last;
  return `${list[0].toUpperCase()}${list.slice(1)}.`;
}
