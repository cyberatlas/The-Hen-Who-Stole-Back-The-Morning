import type { CardText } from './performance';

/** What Wick has to say. He is very small, very sure of himself, and easily startled. */
export const wickLines = {
  /** From inside the sock, the first time a light comes near. */
  psst: [{ lines: ['Psst! No closer, red hen!', 'It’s a monster. It has hands.'] }],
  bigger: [{ lines: ['It got BIGGER!', 'Why did it get bigger?'], loud: true }],
  smaller: [{ lines: ['Oh. It went small again.', 'Maybe it’s shy.'] }],
  /** She has reached for it while it fills the sheet. */
  scared: [{ lines: ['Don’t poke it now!', 'Look at the size of it!'] }],
  dark: [{ lines: ['Now I can’t see it at all.', 'That’s worse.'] }],
  /** The lantern stands far enough back. */
  ready: [{ lines: ['It’s only little, from there.', 'Go on. Poke it. I’ll watch.'] }],
  stuck: [{ lines: ['It grows when the light’s close.', 'Leave the light further back?'] }],
  /** The rake lies in the snow. He stays where he is. */
  unmasked: [
    { lines: ['Gloves. On a rake.', 'I knew that.'] },
    { lines: ['I’m still not coming out.', 'The dark’s big, and I’m not.'] },
    { lines: ['Have you got anything bigger?', 'On our side, I mean.'] },
  ],
  bigIdea: [{ lines: ['Your shadow’s on there, too.', 'What if YOU stood by the light?'] }],
  /** Maude fills the sheet. */
  giant: [
    { lines: ['That’s ENORMOUS!'], loud: true },
    { lines: ['Oh. That’s you.', 'Good. Stay like that.'] },
  ],
  /** Who he is, and what he wants. He says it beside her, where she can see him. */
  hello: [
    { lines: ['I’m Wick. I’m a moth.', 'I live at the porch lamp.'] },
    { lines: ['Tonight it just went out.', 'I flew till I hit a sock.'] },
    { lines: ['I can’t light it. No matches.', 'No hands. But you’ve got a l—'] },
  ],
  /** The same, if she has lit the lamp without his help. */
  helloLit: [
    { lines: ['I’m Wick. I’m a moth.', 'I live at the porch lamp.'] },
    { lines: ['Tonight it just went out.', 'I flew till I hit a sock.'] },
    { lines: ['Wait. It’s ON? You lit it?', 'I’ve sat in a sock all n—'] },
  ],
  tinkLit: [{ lines: ['...night.'] }],
  tink: [{ lines: ['...lantern.'] }],
  wants: [
    { lines: ['The lamp wants oil, and a flame.', 'You bring them. I’ll point.'] },
  ],
  /** He never could keep a secret. */
  holes: [{ lines: ['The eye holes were me.', 'I get peckish.'] }],
  /** The first of three clues to Pockets, who will give it back in Chapter 5. */
  sock: [{ lines: ['There were two socks up there.', 'Somebody took the good one.'] }],
  /** One nudge for each errand. They say what is wanted, and leave the how to her. */
  /** In the dark, as Maude goes under the gate, and as she comes back. */
  under: [{ lines: ['Under the gate? You first.', 'I’ll stay close to the lamp.'] }],
  back: [{ lines: ['Back already?', 'I’d only just got brave.'] }],
  nudgePorch: [{ lines: ['Over there, by the front door.', 'That’s the good lamp.'] }],
  nudgeSoot: [{ lines: ['He won’t budge for us.', 'He might for a warm truck.'] }],
  /** She stands by the truck with the lantern in her beak, and nothing happens. */
  stay: [{ lines: ['A quick visit won’t thaw it.', 'I’d need all evening.'] }],
  closer: [{ lines: ['The truck can’t feel it', 'from all the way over there.'] }],
  melting: [{ lines: ['Ooh. It’s melting.'] }],
  nudgeOil: [{ lines: ['It’s darkest behind the logs.', 'I don’t like it. Let’s look.'] }],
  /** The second clue: the lamp did not go out by itself. Then she leaves him behind with the light. */
  hidden: [
    { lines: ['But that jar lives in the lamp.', 'Somebody hid it back here.'] },
    { lines: ['You mind the oil.', 'I’ll mind the light.'] },
  ],
  nudgeLight: [{ lines: ['It’s had its oil.', 'Now it wants the flame.'] }],
  /** Things she tries on the way that have nothing to do with anything. */
  pumpkinPecked: [{ lines: ['Don’t wake it.', 'It’s got teeth.'] }],
  pumpkinSat: [{ lines: ['It looks better in a hat.'] }],
  tireSat: [{ lines: ['You’re sitting on a hole.', 'With a tire round it.'] }],
  logSat: [{ lines: ['Is it hatching?', 'It’s a log. Never mind.'] }],
  woodpilePecked: [{ lines: ['Do that again!', 'You’re a xylophone.'] }],
  gatePecked: [{ lines: ['It’s snowed shut.', 'Good. It’s dark back there.'] }],
  sheetPecked: [{ lines: ['Frozen stiff.', 'I’d have been a stiff moth.'] }],
  doorPecked: [{ lines: ['They won’t get up', 'until it’s morning.'] }],
  /** What comes out of the snow when she digs. */
  wormFound: [{ lines: ['Shh. He’s in bed.', 'Put him back. Gently.'] }],
  clockFound: [{ lines: ['It says nearly five.', 'It’s said that for ages.'] }],
  noseFound: [{ lines: ['That’s somebody’s nose.', 'I won’t ask whose.'] }],
  buttonFound: [{ lines: ['A button! Keep it.', 'It could be a sledge.'] }],
  /** The third is on the ground. */
  prints: [{ lines: ['Those are hands.', 'Real ones, this time.'] }, { lines: ['I bet they’ve got', 'my other sock.'] }],
} as const satisfies Record<string, readonly CardText[]>;

export type WickTopic = keyof typeof wickLines;
