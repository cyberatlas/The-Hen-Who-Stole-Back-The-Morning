import type { CardText } from './performance';

/** Colonel Brant, who keeps the ice. A first draft, for the rough creek. */
export const brantLines = {
  hello: [{ lines: ['Halt! The ice is closed.', 'Crossing it needs a form.'], loud: true }, { lines: ['Forms are kept', 'on the far side.'] }],
  /** Her lantern slides past him. */
  lamp: [{ lines: ['That lamp had no form.'] }, { lines: ['There is no form', 'for lamps. Carry on, lamp.'] }],
  /** She lands on the first island. */
  air: [{ lines: ['You didn’t cross the ice.', 'You crossed the air.'] }, { lines: ['The air is another', 'department.'] }],
  again: [{ lines: ['I saw that.', 'I am not allowed to have seen it.'] }],
  far: [{ lines: ['So. You’ll be wanting', 'a form.'] }, { lines: ['To take a form,', 'you need a form.'] }],
  lost: [{ lines: ['Lost property. One lamp.', 'Sign here. And here.'] }],
  nothing: [{ lines: ['The ice is closed.', 'It is also slippery.'] }, { lines: ['I guard it until it melts.', 'It melts in the morning.'] }],
} as const satisfies Record<string, readonly CardText[]>;

/** What he says as he carries her back off his ice. */
export const brantCarries: CardText[] = [
  { lines: ['That was ice.', 'It is still closed.'] },
  { lines: ['One hen, returned to sender.', 'Mind the edge.'] },
  { lines: ['I shall have to', 'write this down.'] },
];
export const brantLuggage: CardText = { lines: ['No flying with luggage.', 'Look what happens.'] };
