import type { CardText } from './performance';

/** Dot is round and certain. Fern is thin and has seen something. Pearl is white and vague. */
export type AuntieName = 'dot' | 'fern' | 'pearl';

/** What the shadows on the feed sack show, while they tell her own adventure back to her. */
export type TaleScene = 'owls' | 'river' | 'crow' | 'doubt';

export interface AuntieCard extends CardText {
  by: AuntieName;
  shows?: TaleScene;
  /** All three of them turn to Maude, and mean her. */
  stare?: true;
}

type Chat = readonly AuntieCard[];

/**
 * What the Aunties have to say. They agree with each other about different
 * things. They know that the porch lamp is out, and nothing about why.
 */
export const auntieLines = {
  /** As soon as Maude is off her potato: the reason to go outside. */
  greeting: [
    { by: 'fern', lines: ['The porch lamp’s gone out.', 'It never goes out.'] },
    { by: 'dot', lines: ['I agree. It’s the damp.'] },
    { by: 'pearl', lines: ['I agree too.', 'It’s the turnips.'] },
    { by: 'dot', lines: ['Somebody ought to go', 'and have a look.'] },
    { by: 'fern', lines: ['Somebody who’s already up.'], stare: true },
  ],

  /** What they tell her when she pokes the roost, for where she has got to. */
  lantern: [{ by: 'pearl', lines: ['It’s dark out there, dear.', 'Take the lantern by the door.'] }],
  latch: [{ by: 'dot', lines: ['That latch wants an empty beak.', 'Put the lantern down first.'] }],
  outside: [
    { by: 'fern', lines: ['Well? The porch lamp', 'won’t look at itself.'] },
    { by: 'pearl', lines: ['Take the light with you, dear.'] },
  ],
  /** Called after her through the open door, when she goes out without the lantern. */
  forgot: [{ by: 'pearl', lines: ['You’ve forgotten your light,', 'dear. It’s dark out there.'] }],
  lampLit: [
    { by: 'dot', lines: ['The porch lamp’s lit.', 'You’re welcome.'] },
    { by: 'fern', lines: ['We sat very hard for that.'] },
    { by: 'pearl', lines: ['I’ve still got the cramp.'] },
  ],

  /** Things they notice, once each. */
  tookLantern: [
    { by: 'pearl', lines: ['Is it heavy, dear?'] },
    { by: 'dot', lines: ['She can’t say.', 'Her beak’s full.'] },
  ],
  clonk: [
    { by: 'dot', lines: ['One beak.', 'One thing at a time.'] },
    { by: 'pearl', lines: ['It happens to all of us.'] },
  ],
  potato: [
    { by: 'fern', lines: ['She’s back on the potato.'] },
    { by: 'pearl', lines: ['Any day now, dear.'] },
  ],
  doorknob: [
    { by: 'dot', lines: ['That’s a doorknob.'] },
    { by: 'pearl', lines: ['Don’t tell her.', 'She’s so comfortable.'] },
  ],
  crate: [
    { by: 'fern', lines: ['She’ll fall off that.'] },
    { by: 'dot', lines: ['She’ll fly off that.'] },
    { by: 'pearl', lines: ['I agree with both of you.'] },
  ],
  pail: [{ by: 'dot', lines: ['That’s the good pail.', 'Mind the good pail.'] }],
  /** And what they make of her pecking at things. */
  potatoPecked: [
    { by: 'fern', lines: ['She’s testing the potato.'] },
    { by: 'dot', lines: ['It isn’t done.'] },
  ],
  doorknobPecked: [{ by: 'pearl', lines: ['Nobody’s in, dear.'] }],
  cratePecked: [
    { by: 'fern', lines: ['Who is it?'] },
    { by: 'dot', lines: ['It’s the crate, Fern.'] },
  ],
  pailPecked: [
    { by: 'pearl', lines: ['Is that the dinner bell?'] },
    { by: 'dot', lines: ['It’s the good pail.', 'So, yes.'] },
  ],
  nestPecked: [{ by: 'dot', lines: ['We don’t sleep in those.', 'We’re saving them.'] }],
  /** The egg shelf, while there is nothing on it. */
  shelfPecked: [
    { by: 'dot', lines: ['That’s where we keep', 'the mornings.'] },
    { by: 'pearl', lines: ['We’ve run out, dear.'] },
  ],
  /** She has come home with a painted egg under her. */
  egg: [
    { by: 'fern', lines: ['She’s got an egg under her!'] },
    { by: 'dot', lines: ['It’s wooden, Fern.'] },
    { by: 'pearl', lines: ['It goes on the shelf, dear.', 'By Reginald.'] },
  ],
  window: [
    { by: 'pearl', lines: ['Oh, that’s better.', 'Now I can see Dot.'] },
    { by: 'dot', lines: ['I’ve been here', 'the whole time.'] },
  ],
  reginaldPecked: [{ by: 'dot', lines: ['Don’t wind him up.'] }],
  home: [
    { by: 'dot', lines: ['Were you born in a barn?'] },
    { by: 'fern', lines: ['We all were, Dot.'] },
  ],
  /** Wick has come in with the lantern. */
  moth: [
    { by: 'fern', lines: ['She’s brought a moth.'] },
    { by: 'pearl', lines: ['How nice. Is he hungry?'] },
    { by: 'dot', lines: ['Hide the blankets.'] },
  ],
  /** She has sat down in her old nest box. They let it be quiet, and then somebody can't bear it. */
  oldNest: [
    { by: 'dot', lines: ['So.'] },
    { by: 'fern', lines: ['How about that wind?'] },
    { by: 'dot', lines: ['There isn’t any wind.'] },
    { by: 'pearl', lines: ['And isn’t it lovely,', 'how there isn’t any.'] },
  ],
  /**
   * The tall tale of Chapter 2. They have it from Reginald, who wasn't there. All of it is wrong
   * except the crow, which he missed, and that is the bit that nobody believes.
   */
  stubble: [
    { by: 'dot', lines: ['We heard all about it.', 'There were forty owls.'], shows: 'owls' },
    { by: 'fern', lines: ['She fought them on a river.', 'The river was on fire.'], shows: 'river' },
    { by: 'pearl', lines: ['And then Reginald crowed,', 'dear. And it worked.'], shows: 'crow' },
    { by: 'dot', lines: ['Don’t be silly, Pearl.', 'That bit’s made up.'], shows: 'doubt' },
  ],
  homeCold: [{ by: 'pearl', lines: ['You’ve gone blue, dear.', 'It doesn’t suit you.'] }],
} as const satisfies Record<string, Chat>;

/** What they talk about otherwise, one after another each time she pokes the roost. */
export const gossip: readonly Chat[] = [
  [
    { by: 'fern', lines: ['Something went by outside.', 'On its hands.'] },
    { by: 'dot', lines: ['Feet, Fern.'] },
    { by: 'fern', lines: ['I know what I saw.'] },
  ],
  [
    { by: 'dot', lines: ['We’ve decided to wait', 'for morning.'] },
    { by: 'pearl', lines: ['We’re very good at it.'] },
  ],
  [
    { by: 'dot', lines: ['Mornings have been', 'getting thin.'] },
    { by: 'pearl', lines: ['I agree.', 'So has the soup.'] },
  ],
  [
    { by: 'pearl', lines: ['Reginald says he makes', 'the sun come up.'] },
    { by: 'fern', lines: ['He says he can swim, too.'] },
  ],
  [
    { by: 'fern', lines: ['Who’s shaking the roost?'] },
    { by: 'dot', lines: ['It’s the wind.'] },
    { by: 'pearl', lines: ['I agree. It’s Maude.'] },
  ],
];
