# Learnings

What worked, what didn't, and prompts worth reusing.

## Stage 0

- Say the look of a character with a photo. "One of my hens" plus a picture settled Maude's colouring in one message.
- Software drawing on test machines only has WebGL 2. The WebGPU path is only proven on a real device.
- Three.js 0.188 removed `PCFSoftShadowMap`; it now warns, and the browser test treats warnings as failures.
- A screenshot in both orientations caught the room's corners being cut off on an upright screen.

## Story

- Test a new story idea against the timeline, not only the theme. "The candles are made of the morning" was lovely, but the egg was only stolen tonight and candles were already everywhere. The fix, a sliver a night since autumn, also explained why winter days are short.
- A running joke needs its owner on stage. The Aunties' silence belongs in Chapter 1, and no task had built the Aunties.

## Stage 1

- Amber lamplight pushes every colour toward orange. Maude's browns are mixed duller and greyer than the photo so that she looks right once the lamp is on her, and her pale parts lean grey or pink so nothing reads as gold.
- `maude.html` shows hens on a table under the lamp, from the tilt of the game's camera. Look at a puppet there from the front, both sides and behind, not only from its best side.
- Fit the camera to the room's corners, each at its own depth. Fitting a flat width and height cut off the near corner of the floor.
- Hang the main lamp on the camera's side of whatever matters. With the lamp behind it, the potato was a dark blob.
- Amber light turns tan into gold. Straw and pale wood need greyer colours than they seem to.
- A pale colour that glows turns white on screen. Paint lamp glass deeper than it should look, and put a soft orange haze around it.
- Let the lamp throw a character's shadow on a wall. Reginald's is bigger than he is, so his speech card hangs above it, not over it.
- A white speech card outshines the lamp. Paper on screen should be as dark as paper in that light.
- Seen from the side, a wing lifted sideways shows only its thin edge. Throw it up and back so the feathers face the player.
- Fingers down do not count as a tap on a touch screen, so sound has to be woken when the finger lifts.
- Browser tests take long because each one opens the whole game and draws it without a graphics card. Rougher pictures or no shadows saved only a sixth to a third. Dealing the tests out over eight of GitHub's machines saves far more and leaves every test as it was. Make each test stand alone, or it can't be dealt out.
- Maude has her lamp behind her half the time, and then she is a black shape. A small shadowless light on the camera's side of her, like a photographer's white card, brings her back.
- At 12 poses a second a fast walk only gets four poses per cycle. Matching her speed to her stride makes those four the ones that read best: two contacts, two passes.
- Her first walk bobbed about six times a second, which played as too busy. A longer stride with a wider leg swing slowed the bob by a sixth at the same walking speed. Avoid exactly five poses per cycle: one foot then always gets more poses than the other, and she limps.
- Lay the poses out in a row on one picture to check a walk. Playing it hides the bad ones.
- When the camera follows one character, check that anyone else who speaks is still in the picture. Reginald lost his head in landscape until the camera learned to look between the two.
- GitHub's test machines can be five times slower than ours. Browser tests should jump to a moment, not wait for it to play.

- A switch behind an address option is easy to miss: the link got opened without it. Things we want compared should show in the preview by themselves.
- Fading a flat colour turns paper into glass. What still says paper at 30% is the detail: fibres, a pale torn edge, a fold and a small shadow.
- See-through paper needs pale ink. Dark ink vanishes once the night shows through.
- Test machines take about a second to draw one picture, so clicks queue behind the drawing. In test mode the game now draws every fifth tick, and the clicking and walking tests run three times faster.
- A thumb that only works on half the screen looks like a fault unless the game says so. Show where to touch, not only what it does.
- An iPad in silent mode mutes sound made in code, though videos still play. That is the player's choice, so the game obeys it and offers a tag to turn sound on anyway (`navigator.audioSession.type`).
- Many small sounds need many takes. Maude's feet land five times a second, so each step has eight takes and never plays one twice in a row.
- Compare sounds at the same loudness, or the loudest one wins. Measure it without the low notes an iPad cannot play.
- When two things must agree, such as a step's sound and its print, let one moment cause both. The prints used to count their own distance and were closer together than her feet.
- A sound can be loud and still muffled. Measure how much of it lies between 1,500 and 5,000 hertz: the first crow had almost nothing there. A unit test now checks it.
- Bright is not the same as open. The second crows had little body below 1,000 hertz and a buzz that never changed, which is a kazoo. The person liked the wobble of the toy trumpet one, so that stayed. A throat needs body from 500 hertz up, a beak that opens and closes during each note, and overtones that waver separately.
- A scene that starts by itself loses its first sound, because a page is silent until the first tap, and in Safari a drag to walk is not a tap. Ask for a tap, wait until the sound is awake, and make the sounds while the room loads. The tests all tapped first, so they missed it.
- Let the tin of a carried lantern step with her poses, but let its light glide. A light that jumps 12 times a second makes the whole room twitch.
- When something changes hands, measure its glide from the new holder at once. Leaving that out for one frame threw the lantern's light across the floor. A row of stills showed it, and now a test does.
- A lantern held out in front goes through walls unless it pushes her back. Slide her back a little each frame, so turning at a wall is no jolt.
- The controls reminder grows with every control. Test it unfolded, on a phone held sideways, with the longest list.
- One thumb walking and one on a button is a pinch to an iPad. Safari zoomed the page and ignored the page's own no-zoom setting, so the game stops the gesture itself (`src/core/still.ts`), from the very first finger. The first fix only acted on the second finger, and the zoom came back on the iPad. Now a zoom that still gets through is also shrunk back. Anything that uses two thumbs needs a test with two touches at once.
- When something looks like a camera fault, check the paper buttons. If they grew too, the page zoomed, not the camera.
- A scene that takes the controls away needs a way out. Maude answers a push at once by settling deeper, and gets up early if the player keeps pushing, so nobody thinks the game is stuck. Her three looks before she stands were each a quarter of a second too long: on the iPad the person wanted the whole thing a second shorter.
- Tests that skip the opening never see how the game really starts. `?test=1&opening=1` plays it, and `window.__game.skip(seconds)` moves the clock on without drawing. The first version of that test played in real time: 32 seconds here, over two minutes on GitHub, where it ran out of time.
- A joke played with her back to the camera is lost. After the clonk Maude now turns round to the player, and that also puts the lantern down on the room's side of her, out of the doorway's way.
- When a peck can mean two things, decide which one wins, and hint only at that one. Beside the peg a peck sometimes opened the door while the lantern was the thing glowing. And having put the lantern down to free her beak, she must not snatch it straight back up instead of opening the latch.
- Build a view like a stage: the ground rises towards the back and far things are small and close. From hen height flat ground shows only a thin strip.
- Paper grain on snow looks like waves on water when its fibres run across the view. Run them away from the camera.
- Fog the colour of the night sky makes far things vanish. A slightly paler fog keeps the barn and the hill readable while they stay dark.
- Something seen for the first time is built at that moment, and the game waits for it. Draw every new view once while loading. Test machines hardly show the difference, so ask the person on the iPad.
- An edge of the world needs something in the way. Maude stopped at the end of the step for no visible reason, which looked like a fault. A bank of snow says it.
- Straight-cut card is fine for a barn, but not for things near the camera. The truck needed curved sides and rounded edges.
- Straight-cut card turns a person into a stick figure. The first scarecrow was a flat coat and a box for a head. Stuffed cloth that sags between its strings, straw at every opening and patches with stitches made him somebody. The fold shading is painted into his corners, so he is still one mesh.
- The moon stands behind the field, so everything there faces us from its dark side. Anything with a face needs paler colours than it seems to: the scarecrow is twice as pale in the yard as he will be beside a lantern (`buildScarecrow(pale)`).
- A camera that always looks one way can't show the door behind it. Lamplight on the snow, a trail of footprints and snowbanks shaped like a funnel lead her home. That was not enough: see the note on walking blind further down.
- A camera that has to see over something should swing up on an arc. Lifting it straight up made Maude tiny.
- The card that brightens Maude indoors made a pink puddle on snow. Out of doors it hangs higher and dimmer.
- Check a new place by flooding it: a test walks everywhere she can reach and proves there is a way to each thing and no way out.
- Give music its own way out to the speaker, and let it hush while someone performs. The silence after Reginald's crow is the joke.
- Making a tune in code takes about a second. Do it in a worker, or the game stops for it.
- A plucked string made from pure noise sounds like a different instrument on every note. Start it from the shape a finger pulls, with only a little noise on top.
- We can't hear our work here, so check what can be measured: beats per bar, pitch, loudness, and how much of each instrument lies where an iPad's small speakers can play it. Then let the person's ears choose.
- A loop of 44 seconds sounds samey soon. Letting players join and drop out by section makes it over two minutes long without writing a new note.
- Change the tune a moment after Maude has changed place, not at the threshold, or it flips back and forth while she stands in the doorway.
- `npx playwright test` by itself tests the last build. Run `npm run build` first, or the tests pass on old code.
- Repeating the paper grain more often makes snow into carpet, and dark patches make it mud. What says cotton is pale: soft tufts with blurred creases, and loose fibres lying in wisps. The early tries failed on contrast, not on detail.
- Without real shadows, things float. A dark patch that fades out over half a unit to a unit is enough to ground a house. Too faint is the usual mistake.
- Something that should be made of the ground must be the ground. Drifts laid on top looked like stones, even in the right colour. Pushing up the sheet of snow itself leaves no seam.
- A rounded lip that hangs unevenly over the edge does more for snow on a roof than the lumps on top. Keep the board underneath a little smaller, or it cuts through.
- Whether a rule is fun is a question for a rough page of its own, not for the game. The Owl's rule is a small file without any drawing (`src/rooms/stubble/owl.ts`), so a test can walk the field hundreds of times with a quick, slow or careless player before anybody plays it.
- Two chapters need not share a scene. The field has its own Maude, camera and lantern, and the farm stands still while she is out there, so coming home needs no rebuilding. What they share (sound, music, buttons, the thumb) is handed over in one list (`Shared` in `src/rooms/stubble/crossing.ts`).
- A rule the player has learned may get one harder version, if somebody says why. In the open field the Owl also takes a light that hangs still from a beak, so standing still no longer works and putting the lantern down does. That is what the ice puzzle needs, and without it a patient player could carry the lamp past the whole puzzle.
- A dark moment between two places hides the building of the next one. Put a line of the story in it, or it looks like a fault.
- A hunter that flies at the last place where it saw the light needs no list of cases. Stopping early, stopping late and walking off too soon each turn out as you would expect.
- Danger behind the camera can't be seen, so the all-clear has to be: the moon and the music come back at the moment when it is safe to walk, and not before.
- Compare from fixed spots with the same test tools each time: `window.__game.stand` puts Maude and the camera back exactly.
- Lay the grain on boards by their size, not one sheet to a side, or a long board smears it. The right size alone still looked like tweed. Wood needs fibres that run along the board, about four times longer than they are wide.
- A box from a computer has edges no knife can cut. Move each corner by up to 3% and sand the edges about a fortieth of a unit wide. Half of that could not be seen on an iPad-sized picture. It costs 2 to 4% more triangles.
- Never stretch a finished board to make a longer one: its edges stretch too. Cut it again at its new size.
- Nothing at night should be painted near black. Paint that looks dark blue by day has no grain left under the moon, and reads as a hole.
- A thing that is "too dark to see" must really be gone until it is lit, and the peck must not find it either. A darker patch on the snow is enough of a hint that there is something to look for.
- When she puts something down to free her beak, give the next peck a longer reach for what she freed it for. Otherwise she takes the lantern straight back.
- Someone who answers every peck stops her from ever putting the lantern down beside them. Soot answers each thing once, until she has gone away and come back.
- The prize of a puzzle can appear behind the player. When the porch lamp lights, the camera turns to the handprints for a moment, and lets go as soon as she walks.
- A thing lit from behind looks grey, however pale it is. The candle stub needed a little glow of its own.
- Show the cold only once it is a danger. With her lantern Maude is a little chilly all the time, and frost that never leaves says nothing.
- `tests/browser/errand.spec.ts` plays the chapter from the lantern to the gate. It jumps from place to place, so it proves that every step works, not that a player will find it.
- A camera that only ever looks one way makes every way back a blind walk. The person felt it at once: footprints and lamplight are no help to a player who can't see where they are going.
- A camera that flips half a turn in under a second feels broken, even when it ends up in the right place. It now drifts round at a steady speed, and starts before she reaches the edge of the picture.
- When the camera turns, a held push must keep its direction on the ground until the player lets go or clearly moves the thumb. Otherwise the push that turned the camera turns it back again, for ever.
- Test a camera with a random, busy thumb and look at the worst moment: how fast it turns, how far it jumps, whether she is in the picture, whether it is in a wall. `tests/unit/turning.test.ts` found the doorway and the porch, which no planned walk had.
- A number just below zero raised to a broken power is no number at all. Here it drew nothing odd; on the iPad it was a black ring round the water tin. Put a floor under anything that fades to nothing at a rim.
- Something pale and round lying in straw is an egg, whatever it was meant to be, and in this story an egg is never a prop. The first doorknob looked exactly like one. Now it is faceted, blue and still on its plate with the keyhole.
- The card that bounces light onto Maude is a real light near the floor. Anything standing under it gets a white spot, so it is held higher over furniture.
- A hop on the run lands with the thumb still pushing. Give the player a third of a second on top before a push at the edge means "down", or every running hop bounces straight off.
- When two branches meet, look for what neither could have: a hop had no sound, because the branch with hops had no footsteps and the branch with footsteps had no hops.
- A sound that comes with every step must sit well under the music. The footsteps were halved after the first play with both together. Judge the loudness of a sound in the whole mix, not on its own page.
- An errand without a reason reads as nothing to do. The yard had three puzzles in a row, and the person still said there wasn't much story: nobody had told them that the lamp was out, or that it mattered. Give the reason first, from somebody with a voice.
- The monster's shadow is worked out from where the lantern really stands, and drawn from the same outlines as the rake. So every place the player tries gives the right answer, and nothing needed to be animated by hand.
- A shadow on one sheet needs no real shadow light. A glow painted on the sheet, with the shape left out of it, costs next to nothing.
- Work that was not chosen can still be cast. Two of the three Aunties are cut from the designs that lost to Maude, so they look like family without looking like her.
- Seen head on from above, a sitting hen is a ball with a comb. Turn each one a different way and keep her beak up, and she has a face again.
- Somebody high up needs the camera to look higher and stand back a little, or a card about Maude hangs over an empty wall.
- Funny lines about the player belong to moments, not to a timer. The Aunties remark on each thing once, drop a remark that is six seconds late, and say nothing while the door opens on the farm.
- A puzzle that sends her back and forth fights a camera that comes round behind her. In the person's recording it turned right round five times in twenty seconds. In front of such a puzzle the camera now stays put, like a camera at a stage (`stage` in `src/core/trail.ts`).
- Somebody who explains himself must be in the picture while he does it. Wick used to talk from beside the lantern, which was behind the camera.
- The best second half of a puzzle turns the first half round: what was too big and frightening is what you then have to become.
- A title can tell the story before anybody speaks. The word that was stolen is the one that is only holes.
- A camera that goes from outside to inside needs something to move out of the way. The coop's roof already lifts like a lid, so the way in goes over the wall, not through it.
- Things that are only funny must never win a peck from things that matter. They sit in a second row (`trifle` in `src/core/beak.ts`), and the Peck button doesn't stir for them, or everything would look important.
- Reach is measured from the edge of a thing, not from its middle, or she can't peck at a truck she is standing against.
- Small noises follow from the state of the game, not from calls all over the code: one place compares now with a moment ago (`src/foley/ear.ts`).
- Play the chapter once at every size of screen. On an upright one, Soot gave his most useful line from outside the picture, and no test had noticed.
- Tests that jump from place to place prove each step, not the way between them. `tests/browser/on-foot.spec.ts` walks the whole chapter with the keys, from the title to the gate, and reads every card on the way. A second one plays a careless player, which found the biggest gap: she could walk out without her lantern, and nobody said a word until she froze.
- The rule that sends a player out with an empty beak (put the lantern down to open the door) is also the moment they forget it. Look at what each lesson leaves behind.
- A line that matters must wait for the player. Soot told an empty yard where the oil was, if Maude had wandered off while the hood warmed.
- After anything that puts Maude somewhere else, check that she is in the picture. Carried home, she used to land where the camera looked out of the door and past her.
- Optional things get done in any order. For each one ask what its characters would say if it came last: Wick asked for a lamp that was already burning.
- A hint that is only charming is not a hint. The person freed Wick, heard "that truck looks chilly", and still had no idea what to do. Our first fix gave instructions at every step, and that was too much. What works is in between: point the way, say what is wanted, and hint at the how only after the player has tried.
- A hint said once is a hint missed. Repeat the one that matters after a couple of minutes, on a clock of its own, so that jokes in between don't put it off.
- "Nobody could call it pointing" was written in the code as a virtue. If a character promises to point, he has to point.
- Save what has been done, not where everything is. A dozen yes-or-no facts put the yard back, and nobody can be saved while freezing or half way through a jump.
- Every preview shares the public game's web origin, so a save is named after the folder in the address.
- In the field, what is half done is worth keeping too: scratching ice clear takes long enough that losing it would sting. Snow is one character a square.
- A bird's folded wing and its open wing are two different pieces, swapped between poses, as Soot's bodies are. One wing that did both would have to bend like cloth.
- Build an open wing hanging from a body that stands upright. Tip the body forward and the same wing is flying; leave it upright and it is braking or pouncing.
- Compare looks doing what the character will do, in the light it will be met in. Three Owls that only sat under a lamp would have been a choice about hats.
- Count a new puppet's triangles before calling it done. The Owl's hundreds of small feathers needed only half as many folds as Maude's, and nobody can see the difference.
- Light in a puzzle can be painted and still follow rules. The rules (`ditchLight.ts`, `tinsBeam.ts`) know nothing about drawing, so a test can try every way the pie tins can face. That found a shortcut that skipped the high tin.
- Let the thing that is stuck give the hint. Light seeps a little way under the snow that stops it, and the tin that sends it astray stirs in the wind. Nobody has to say a word.
- The goal of a puzzle has to be in the picture while the player works on it. Held upright, the Owl's branch was off screen until the camera stood still for the pie tins.
- The camera out of doors stands behind her, so whatever flies out behind her flies out of the picture. What the player should notice has to land beside her.
- Dig by pushing the snow's own points down, with a scrap of brown felt lying ready underneath. Where the snow sinks below the felt, the edge of the hole draws itself.
- One button can do two things if the first is never late. A tap on Peck still acts at once; only putting something down waits for the button to come up.
- "One task, one pull request" fitted Stage 1, when every task was new ground. In Stage 2 it left the person a stack of pull requests to merge in order, and the gaps between pieces showed only once they were together. Now one playable piece is one pull request, walked through before the person gets it.
- One rule can carry a new job. The Owl comes for light that moves, so scratching with a lantern in her beak brings it too, and digging became a game of nerve without a new rule. It also lets a player find out that a lantern on the snow is safe, just before the ice needs it.
- A quiet moment has to be guarded in the code. In the round dent the music stops, but Wick chatted on about the lamp until he was told to wait.
- Sheets of snow that overlap only show it where one of them has a hole. The ice's banks reached under the scarecrow's melted circle and drew a blue wedge across it.
- Judge a night creature in the real field, not only on the choosing page. By the lamp the Gentleman was fine; on his branch he was a black shape until his colours were doubled there (`pale` on `OwlBird`), as the scarecrow's are in the yard.
- A puzzle seen whole is a signpost. The ice lay open all the way to the scarecrow, so the person took it for decor that pointed to the end. Now it shows itself only as the light gets there.
- Leave room for the careful player. The person left the lantern a step behind to look at the ice in safety, and nothing happened, because it had to stand closer. If an idea is right, being a step off should not spoil it, and a peck at a puzzle should always get an answer.
- A puzzle has to say what it is for before it asks how. At the pie tins the person saw tins, a bucket and an Owl, and no goal. Now the Owl boasts about its hours.
- Whatever looks like the thing she carries will be pecked. The scarecrow's lantern gave no answer, and that felt like a fault.
- A sign that is buried is no sign. The straw mat for the lantern lay under the ice's own snowbank, and every test passed.
- On machines without a graphics card, drawing is nearly all a browser test does. A test that has stopped the clock now draws only the pictures it asks for (`draw()`), and takes about two thirds of the time for the same steps and screenshots.
- A preview goes up right after the unit tests and the build, while the browser tests carry on. Waiting for them all made the person wonder if something was broken. The public game still waits for every test. The person asked what is lost that way, so a tag on the preview says how its tests are going.
- Look for a stage that is already there. The coop's wall was too low and too full for shadow puppets, but a sack over the roost leans towards the camera, with the three who tell the story sitting right on top of it.
- What she puts down for something must stay down until that something has had enough. A stuck egg needs a peck, a scratch and another peck, and in between she kept picking the lantern up again (`wantsMore` in `src/core/beak.ts`).
- Advice may not go stale like a joke does. The Aunties' word on where an egg goes was lost behind their chat about the lamp, and only a walk through the whole chapter showed it.
- A red cap with a white rim is Father Christmas, whatever it was meant to be. The Owl's nightcap is blue.
- Paper layers in a hollow egg never quite fitted it, and the iPad showed the gap. Now every sheet is bigger than the egg, and the shader cuts it where the camera's line crosses the opening (`Daylight` in `src/rooms/mornings/paperCuts.ts`).
- What makes flat shapes look like cut paper: a light edge along the top and a dark one along the bottom, a soft shadow under each piece, a white core where it was torn, and one light that reaches every layer.
- A test that taps twice within a time limit has to stop the game's drawing first. Two taps that took under a second here took more than four on GitHub, so the second one counted as a first, and the eggs reached the public game late.

## Prompts: before and after

None yet worth keeping.
