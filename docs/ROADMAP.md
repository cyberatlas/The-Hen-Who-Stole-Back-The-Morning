# Roadmap

Each task changes one visible thing. Tasks that make one playable piece go into
one pull request, with a commit or more for each. Tasks in the same
**wave** can be built at the same time; a wave starts when the one before it is
merged, unless a task says it needs less.

Stage 0 (the empty lamp-lit room, checks and public link) passes when the room
opens on the iPad from the public link.

## Stage 1: one room, the coop

| # | Task (what you see) | Needs | Wave |
| --- | --- | --- | --- |
| 1.1 | Three versions of Maude side by side on a test page. **You choose one.** | Stage 0 | A |
| 1.2 | The coop is dressed: roosts, nest boxes, the potato | Stage 0 | A |
| 1.3 | A door with a latch in one wall (closed, does nothing yet) | Stage 0 | A |
| 1.4 | The lantern hangs by the door, glowing | Stage 0 | A |
| 1.5 | The chosen Maude walks with keyboard and touch; poses step 12 times a second, with a switch to compare stepped position | 1.1 | B |
| 1.5b | A paper tag that unfolds to remind you of the controls | 1.5 | B |
| 1.6 | The camera follows her smoothly | 1.5 | C |
| 1.7 | Peck picks up and puts down the lantern; its light follows her | 1.4, 1.5 | C |
| 1.8 | The door opens only with an empty beak, onto the dark farm | 1.3, 1.7 | D |
| 1.9a | Reginald crows at the dark, nothing happens, and he crows again, louder | 1.2 | B |
| 1.9b | When he gives up, Maude gets off her potato, and the player takes over | 1.5, 1.9a | D |

Stage 1 passes when a screenshot makes someone ask what it is, and walking
around is fun by itself.

## Stage 2: Chapter 1, the yard

| # | Task (what you see) | Needs | Wave |
| --- | --- | --- | --- |
| 2.1 | The yard at night: fence, woodpile, old truck, porch, snow. Maude can walk in it, from the coop door to the porch. The gate stays shut, for Chapter 2 | Stage 1 | E |
| 2.2 | Soot, standing and talking on a paper card | Stage 1 | E |
| 2.3 | A title screen: the coop from outside at night, with the game's name pegged to red yarn above it. MORNING is only the holes in the cards. The first tap pulls the yarn up and the camera comes in over the open side, straight into Reginald's scene. In `src/core/garland.ts`, `letters.ts` and `titleShot.ts` | Stage 1 | E |
| 2.4a | First music, generated in code, with a tune for each place: the coop, the yard, and the yard once the porch lamp is lit. Chosen by ear, in `src/music/places.ts`: Barn groove with drums and players who come and go, After dark, and Porch light. A paper slip names the song and lets the player pick any other from the songbook, or leave it on automatic. | Stage 1 | E |
| 2.4b | Handmade sound effects, generated in code: paper rustles, felt taps, a cork for footsteps. The recipes are in `src/foley/noises.ts`; `makeNoises` in `src/main.ts` says when each one plays | Stage 1 | E |
| 2.5 | Warm and cold: Maude puffs up, frost creeps in, a friend carries her back | 2.1 | F |
| 2.6 | The woodpile puzzle: find the oil jar with a lantern left behind | 2.1 | F |
| 2.7 | Wick drifts toward what matters | 2.1 | F |
| 2.17 | The monster on the bedsheet: a shadow that grows as the lantern comes near, and is only gloves on a rake. The first puzzle in the yard. Built together with 2.7 | 2.1 | F |
| 2.8 | The lantern warms the truck hood, and Soot moves off the steps | 2.2, 2.5 | G |
| 2.9 | Filling and lighting the porch lamp reveals the gold handprints, and a dropped candle stub with the same gold in it | 2.6, 2.8 | H |
| 2.10 | Music thins with the cold and returns near warmth. The band does this in `src/music/arrange.ts`, with the warmth from `src/light/warmth.ts` | 2.4a, 2.5 | G |
| 2.11 | Space hops Maude onto low things in the coop; on something round she sits if she keeps still. Adds the Hop button and its line in the controls reminder | 1.8, 1.9b | E |
| 2.12 | Everything in the coop answers a peck or a sit: a wobble, a tap or a short line. What can be pecked is in `src/rooms/trifles.ts`; the Aunties remark on most of it. Pecking at Reginald's stage gets him talking, and in the end another crow | 2.11 | F |
| 2.13 | The Aunties on the top roost, talking on paper cards. Built together with 2.14: their lines are in `src/story/auntieLines.ts`, and `src/story/gossip.ts` decides who says what, when | 1.9b | E |
| 2.14 | Maude's old nest box: she sits, the music stops, the Aunties go quiet and then change the subject | 2.4a, 2.11, 2.13 | F |
| 2.15 | The yard answers too: things to hop on, peck and sit on. No hop may skip the woodpile or Soot. A soft jack-o'-lantern, a tire and a log, in `src/rooms/yard/oddments.ts`. Wick has a line for each | 2.1, 2.12 | G |
| 2.16 | Maude's footsteps on boards, straw, porch and snow. Cork band, chosen by ear: cork and felt taps, softly in tune with the farm's music. The other styles can be heard at `steps.html`. The sound and the footprint both come from `src/footsteps/footfall.ts`, the moment her foot lands | 2.1 | F |

Built together on one branch, one commit for each piece: 2.2, 2.5, 2.6, 2.8, 2.9
and 2.10. The rest of the yard's story now runs from the coop door to the gate.
The same branch also holds 2.11 and 2.16, so the whole chapter can be played in
one place. A hop lands with a sound of its own.

Built together after that: 2.3, 2.4b, 2.12 and 2.15, the last of Stage 2.

Stage 2 passes when we play Chapter 1 start to finish from the public link and
never need to be told what to do.

If time runs short, cut title screen polish (2.3) first, then 2.10, then 2.15.

## Stage 3, first half: Chapter 2, the Stubble

Starts once Stage 2 has passed. The story and the rules are in "Chapter 2, step by step" in [GAME.md](GAME.md).

| # | Task (what you see) | Needs |
| --- | --- | --- |
| 3.1 | The Owl crossing in plain shapes, on a test page: the rule, the shadow, the warning. **You decide if stopping and starting is fun.** If it isn't, the rest of this table changes | Stage 2 |
| 3.2 | Saving, so a reload doesn't lose two chapters | Stage 2 |
| 3.3 | Hold Peck to scratch, and snow that can be dug. A quick tap still pecks; with a full beak it now puts things down when the button is let go | 3.1 |
| 3.4 | The field as a place of its own, and the way under the gate | 3.1, 3.3 |
| 3.5 | The Owl as a puppet: flight, voice and manners | 3.1 |
| 3.6 | The trail under the snow, and corn bundles to wait behind | 3.4, 3.5 |
| 3.7 | Light running through the ice ditch | 3.4 |
| 3.8 | The scarecrow, the pie tins and the Owl's bedtime | 3.5, 3.7 |
| 3.9 | The stub, the round dent, Wick's hints and the way out to the creek | 3.8 |
| 3.10 | The first tall tale, as shadow puppets on the coop wall | 2.13, 3.9 |

The music can start from Tiptoe, in the songbook. The sledding game comes after the crossing is fun.

The painted eggs of Chapters 1 and 2 and the shelf in the coop are built. To add one: its words in `src/story/mornings.ts`, its paint in `src/rooms/mornings/egg.ts`, the paper in its lid in `trinketBox.ts`, its scene in `scenes.ts` and its hiding place in `places.ts`. The shelf already has its window. Found and shelved eggs are saved as their own part, `mornings`, and a new egg needs nothing for that.

## Later stages: story threads to remember

Not tasks yet. See "The threads underneath" in [GAME.md](GAME.md).

- Stage 3: the tall tales as shadow puppets on the coop wall, and flutter for the high places.
- Stage 4: the list of late mornings, and the market candle whose gold drifts away.
- Stage 5: Tallow's spoon and his blank egg, the candles going out on the hill, and the blank egg filling in.
