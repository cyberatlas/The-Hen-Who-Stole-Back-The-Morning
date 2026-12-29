Joints, poses and stepped animation.

- `craft.ts`: felt, paper, wire and pins, and the shapes made from them.
- `designs.ts`: the versions of Maude, as numbers.
- `maude.ts`: builds a hen from a design. Every piece is rigid and hangs from a named joint.
- `stepper.ts`: the clock that changes poses 12 times a second.
- `poses.ts`: Maude's walk and her standing still, each pose worked out from its number.
- `walk.ts`: where she is, moving smoothly. `hen.ts` puts the two together.
- `prop.ts`: something she can carry, hanging, held or standing.
- `showcase.ts`: the page at `maude.html`, for looking at the hens up close.
- `reginald.ts`: builds the rooster. `reginaldPoses.ts` gives his pose for each moment, `reginaldVoice.ts` makes his crow.
- `owl.ts`: builds the Owl from a design in `owlDesigns.ts`. `owlPoses.ts` gives its pose for each thing it does, `owlCalls.ts` its voice.
- `owlBird.ts`: the Owl alive: `do('talking')`, `watch(light)`, `flyTo(points, facing)`, `swoop(target, seconds)`. It knows no rules; the field tells it what to do.
- `craftTable.ts`: the table and name cards of the pages for choosing a look. `owlShowcase.ts` is the page at `owl-looks.html`.
