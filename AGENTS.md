# The Hen Who Stole Back the Morning

A storybook adventure for the browser. The design is in `docs/GAME.md`, the
current tasks in `docs/ROADMAP.md`. Read both before changing the game.

Priority when documents disagree: the rules here, then `docs/GAME.md`, then anything else.

## Run, test, build

```sh
npm ci                 # install the locked versions
npm run dev            # play locally
npm run check          # type check, unit tests, build, browser test
npm test               # unit tests only
npm run test:browser   # build and load the room in Chrome
npm run build          # output in dist/
```

The browser test needs `CHROME_PATH` to point at an installed Chrome. Do not run
`playwright install`. Screenshots are written to `screenshots/`.

Address options: `?test=1` exposes `window.__game` and holds the flame still,
`?test=1&opening=1` plays the opening too,
`?debug=1` shows the graphics path and the sound's state, `?webgl=1` forces WebGL 2,
`?field=1` starts in Chapter 2's field (`src/rooms/stubble/`),
`?home=1` starts in the coop, just back from the field, as the Aunties begin their tall tale,
`?compare=1` adds buttons for movement and, in the field, for the Owl's temper (always on in previews).

On a preview, a paper tag says whether its browser tests are still running, passed or failed (`src/core/testTag.ts`).

Three pages beside the game are for choosing: `maude.html` (her look), `steps.html` (her footsteps) and `owl-looks.html` (the Owl's look, flight and voice).

`sled.html` is a rough try of the first minigame, sledding on a grain scoop (`src/rooms/sledding/`). The game does not link to it yet. The slope is data in `course.ts`, the rules are in `run.ts`.

## Layout

`src/core/` loop, input, saving · `src/puppet/` joints, poses, stepped animation ·
`src/light/` lantern, warmth, fog · `src/rooms/<place>/` one folder per place, and `digging/` for snow that can be dug anywhere ·
`src/story/` dialogue and events · `src/music/` tunes and instruments · `src/footsteps/` what her feet sound like · `src/foley/` every other small noise · `public/` sounds and textures · `tests/`

Levels and dialogue are data, separate from code. Keep dependencies few and
pinned, and commit the lockfile. No secrets in the repository.

## Three rules for every decision

1. **One beak.** Maude can carry one thing at a time.
2. **Funny first, spooky second.** Never cruel.
3. **Handmade everywhere.** If it couldn't sit on a craft table, it doesn't belong on screen.

## Six art rules

1. **Puppets step, the camera glides.** Poses change about 12 times a second; camera, fog and flicker run at full speed.
2. **Maude's body steps, her position doesn't.**
3. **Nothing bends that wouldn't bend on a table.** Rigid paper and felt pieces joined by pins.
4. **Every pose is slightly different.** Texture and outline shift a little with each pose.
5. **Gold belongs to the morning.** Nothing else is truly gold.
6. **One warm light, one cold world.** One main lamp per scene; beyond it, everything fades to blue.

## How we work

- Claude writes all the code. The person directs, plays and merges. No coding lessons or quizzes.
- One playable piece, one pull request: something the person can play and judge in one go. Its tasks are commits in it. A fix or note goes into the open pull request it belongs to.
- Small, undoable changes: make them and say so. Story, look, tools, scope or process: propose first.
- When a decision changes, update the docs, and note what was learned in `docs/LEARNINGS.md`.
- New ideas go in `docs/PARKING.md` until the current stage has passed.
- Record every outside file in `docs/ASSETS.md`.

## Definition of done, for every task

1. Checks pass.
2. You have looked at the screenshot and fixed what is wrong with it.
3. If it changes play, you have walked the piece from start to end like a player, together with what comes before it.
4. The pull request says what you verified and what you could not.

Test machines have no graphics card: judge beauty and speed on the iPad.
