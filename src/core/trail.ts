import { MathUtils, Vector3 } from 'three/webgpu';
import { seenFrom, type Solid, type Spot } from './collide';
import { LAG, LEAD } from './follow';
import { Spring } from './spring';

/** Something tall enough to hide her when she goes behind it. */
export interface Screen {
  solid: Extract<Solid, { kind: 'turned' }>;
  height: number;
}

/** The camera in the doorway: just inside, at hen height. */
const DOORWAY = { back: 0.48, height: 1.36, looksAt: { across: 0.05, height: 1.5, away: 9 } };
/** How far out she is when the camera follows her through the door, and when it stands just outside. */
const THROUGH = { from: 1.6, to: 3.6 };
/** Just outside: past the wall, but under the lintel. */
const OUTSIDE = { away: 0.5, height: 1.75 };
/** Out in the open it hangs further back. All reached this far from the door. */
const OPEN = { from: 9, back: 6.3, height: 2.75, ahead: 3, looksAtFirst: 0.75, looksAt: 1.2 };
/** What must show of her behind something: from here up. And how steeply the camera may look down for it. */
const HEAD = 0.55;
const STEEPEST = 2;

const { lerp, smoothstep } = MathUtils;

/** The camera out of doors. It follows her from behind at hen height, always looking at the farm. */
export class Trail {
  readonly position: Vector3;
  readonly target: Vector3;
  private readonly springs: [Spring, Spring];

  constructor(
    private readonly doorway: Spot,
    private readonly screens: Screen[] = [],
  ) {
    ({ position: this.position, target: this.target } = this.goal(doorway, { x: 0, z: 0 }, 0));
    this.springs = [new Spring(this.position, LAG), new Spring(this.target, LAG)];
  }

  /** `floor` is how high the ground is where she stands. */
  update(maude: Spot, velocity: Spot, floor: number, seconds: number): void {
    const { position, target } = this.goal(maude, velocity, floor);
    this.springs[0].update(position, seconds);
    this.springs[1].update(target, seconds);
    // It lags behind her, and must still go through the door, not through the wall.
    const { x, z } = this.doorway;
    if (this.position.z > z - OUTSIDE.away) this.position.x = MathUtils.clamp(this.position.x, x - 0.35, x + 0.35);
  }

  private goal(maude: Spot, velocity: Spot, floor: number): { position: Vector3; target: Vector3 } {
    const { doorway } = this;
    const away = doorway.z - maude.z;
    const out = smoothstep(away, THROUGH.from, THROUGH.to);
    const open = smoothstep(away, THROUGH.to, OPEN.from);
    const x = lerp(doorway.x, maude.x + velocity.x * LEAD, out);

    const height = lerp(lerp(DOORWAY.height, OUTSIDE.height, out), OPEN.height + floor, open);
    const back = lerp(THROUGH.to - OUTSIDE.away, OPEN.back, open);
    // Swings up over her, no nearer and no further, when something is in the way.
    const usual = (height - floor - HEAD) / back;
    const slope = Math.max(usual, this.clears(maude));
    const level = back * Math.sqrt((1 + usual ** 2) / (1 + slope ** 2));
    const position = new Vector3(
      x,
      slope === usual ? height : floor + HEAD + slope * level,
      away < THROUGH.to ? doorway.z + lerp(DOORWAY.back, -OUTSIDE.away, out) : maude.z + level,
    );

    const { across, height: eyes, away: far } = DOORWAY.looksAt;
    // From a far view to one with her in it, before she can wander off to the side.
    const near = smoothstep(away, THROUGH.from, THROUGH.to + 1);
    const target = new Vector3(
      x + across * (1 - out),
      lerp(eyes, lerp(OPEN.looksAtFirst, OPEN.looksAt, open) + floor, near),
      lerp(doorway.z - far, maude.z - OPEN.ahead * (usual / slope), near),
    );
    return { position, target };
  }

  /** How steep the view has to be to see her head over whatever stands between her and the camera. */
  private clears(maude: Spot): number {
    let steepest = 0;
    for (const { solid, height } of this.screens) {
      for (let off = 0.1; off < OPEN.back; off += 0.1) {
        const { x, z } = seenFrom({ x: maude.x, z: maude.z + off }, solid, solid.turn);
        // It starts to rise a little before she disappears.
        const near = 1 - smoothstep(Math.abs(x), solid.halfWidth, solid.halfWidth + 0.8);
        if (near > 0 && Math.abs(z) < solid.halfDepth) steepest = Math.max(steepest, near * Math.min(STEEPEST, (height - HEAD) / off));
      }
    }
    return steepest;
  }
}
