# Learnings

What worked, what didn't, and prompts worth reusing.

## Stage 0

- Say the look of a character with a photo. "One of my hens" plus a picture settled Maude's colouring in one message.
- Software drawing on test machines only has WebGL 2. The WebGPU path is only proven on a real device.
- Three.js 0.188 removed `PCFSoftShadowMap`; it now warns, and the browser test treats warnings as failures.
- A screenshot in both orientations caught the room's corners being cut off on an upright screen.

## Stage 1

- Amber lamplight pushes every colour toward orange. Maude's browns are mixed duller and greyer than the photo so that she looks right once the lamp is on her, and her pale parts lean grey or pink so nothing reads as gold.
- `maude.html` shows hens on a table under the lamp, from the tilt of the game's camera. Look at a puppet there from the front, both sides and behind, not only from its best side.
- Fit the camera to the room's corners, each at its own depth. Fitting a flat width and height cut off the near corner of the floor.
- Hang the main lamp on the camera's side of whatever matters. With the lamp behind it, the potato was a dark blob.
- Amber light turns tan into gold. Straw and pale wood need greyer colours than they seem to.
- A pale colour that glows turns white on screen. Paint lamp glass deeper than it should look, and put a soft orange haze around it.
- Maude has her lamp behind her half the time, and then she is a black shape. A small shadowless light on the camera's side of her, like a photographer's white card, brings her back.
- At 12 poses a second a fast walk only gets four poses per cycle. Matching her speed to her stride makes those four the ones that read best: two contacts, two passes.
- Her first walk bobbed about six times a second, which played as too busy. A longer stride with a wider leg swing slowed the bob by a sixth at the same walking speed. Avoid exactly five poses per cycle: one foot then always gets more poses than the other, and she limps.
- Lay the poses out in a row on one picture to check a walk. Playing it hides the bad ones.

- A switch behind an address option is easy to miss: the link got opened without it. Things we want compared should show in the preview by themselves.
- Fading a flat colour turns paper into glass. What still says paper at 30% is the detail: fibres, a pale torn edge, a fold and a small shadow.
- See-through paper needs pale ink. Dark ink vanishes once the night shows through.
- Test machines take about a second to draw one picture, so clicks queue behind the drawing. In test mode the game now draws every fifth tick, and the clicking and walking tests run three times faster.
- A thumb that only works on half the screen looks like a fault unless the game says so. Show where to touch, not only what it does.
- Let the tin of a carried lantern step with her poses, but let its light glide. A light that jumps 12 times a second makes the whole room twitch.
- When something changes hands, measure its glide from the new holder at once. Leaving that out for one frame threw the lantern's light across the floor. A row of stills showed it, and now a test does.
- A lantern held out in front goes through walls unless it pushes her back. Slide her back a little each frame, so turning at a wall is no jolt.
- The controls reminder grows with every control. Test it unfolded, on a phone held sideways, with the longest list.
- One thumb walking and one on a button is a pinch to an iPad. Safari zoomed the page and ignored the page's own no-zoom setting, so the game stops the gesture itself (`src/core/still.ts`), from the very first finger. The first fix only acted on the second finger, and the zoom came back on the iPad. Now a zoom that still gets through is also shrunk back. Anything that uses two thumbs needs a test with two touches at once.
- When something looks like a camera fault, check the paper buttons. If they grew too, the page zoomed, not the camera.
- A joke played with her back to the camera is lost. After the clonk Maude now turns round to the player, and that also puts the lantern down on the room's side of her, out of the doorway's way.
- When a peck can mean two things, decide which one wins, and hint only at that one. Beside the peg a peck sometimes opened the door while the lantern was the thing glowing. And having put the lantern down to free her beak, she must not snatch it straight back up instead of opening the latch.
- Build a view like a stage: the ground rises towards the back and far things are small and close. From hen height flat ground shows only a thin strip.
- Paper grain on snow looks like waves on water when its fibres run across the view. Run them away from the camera.
- Fog the colour of the night sky makes far things vanish. A slightly paler fog keeps the barn and the hill readable while they stay dark.

## Prompts: before and after

None yet worth keeping.
