import type { CardText } from './performance';

/** What Wick has to say. He is very small, very sure of himself, and easily startled. */
export const wickLines = {
  /** From inside the sock, the first time a light comes near. */
  psst: [
    { lines: ['Psst. Red hen.', 'There’s a monster out here.'] },
    { lines: ['Don’t bring that light closer.', 'It has hands.'] },
  ],
  bigger: [{ lines: ['It got BIGGER!', 'Why did it get bigger?'], loud: true }],
  smaller: [{ lines: ['Oh. It went small again.', 'Maybe it’s shy.'] }],
  /** She has reached for it while it fills the sheet. */
  scared: [{ lines: ['Don’t poke it now!', 'Look at the size of it!'] }],
  dark: [{ lines: ['Now I can’t see it at all.', 'That’s worse.'] }],
  /** The lantern stands far enough back. */
  ready: [{ lines: ['It’s only little, from there.', 'Go on. Poke it. I’ll watch.'] }],
  stuck: [{ lines: ['It grows when the light’s close.', 'Leave the light further back?'] }],
  /** The rake lies in the snow. */
  unmasked: [
    { lines: ['Gloves. On a rake.', 'I knew that.'] },
    { lines: ['The eye holes were me.', 'I get peckish.'] },
  ],
  lamp: [{ lines: ['Now: the porch lamp’s gone out.', 'It’s never out. It’s my good l—'] }],
  tink: [{ lines: ['...lamp.'] }],
  wants: [{ lines: ['It’ll want oil, and a flame.', 'You’ve got a flame.'] }],
  /** The first of three clues to Pockets, who will give it back in Chapter 5. */
  sock: [{ lines: ['There were two socks up there.', 'Somebody took the good one.'] }],
  /** One nudge for each errand, for a player who has been wondering for a while. */
  nudgePorch: [{ lines: ['Over there, by the front door.', 'That’s the good lamp.'] }],
  nudgeSoot: [{ lines: ['Cats like it warm. So do I.', 'That truck looks chilly.'] }],
  nudgeOil: [{ lines: ['It’s darkest behind the logs.', 'I don’t like it. Let’s look.'] }],
  /** The second clue: the lamp did not go out by itself. */
  hidden: [{ lines: ['But that jar lives in the lamp.', 'Somebody hid it back here.'] }],
  nudgeLight: [{ lines: ['It’s had its oil.', 'Now it wants the flame.'] }],
  /** The third is on the ground. */
  prints: [{ lines: ['Those are hands.', 'Real ones, this time.'] }, { lines: ['I bet they’ve got', 'my other sock.'] }],
} as const satisfies Record<string, readonly CardText[]>;

export type WickTopic = keyof typeof wickLines;
