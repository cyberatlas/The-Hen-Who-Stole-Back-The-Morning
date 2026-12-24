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

/** Turning round. She has to come towards the camera for this long, and this far from the door, before it swings behind her. */
const TURN = { after: 0.45, clearOfDoor: 3.6, lag: 0.62 };
/** Looking home: how far from her it may stand, and how far it may lean to one side to get past a house. */
const HOME = { backs: [6.3, 5.4, 4.5, 3.7], leans: [6, 10], lean: 0.12, most: 0.6, room: 0.55 };

const { lerp, smoothstep, clamp } = MathUtils;

interface Goal {
  /** The spot on the ground that it all turns about. */
  about: Vector3;
  /** From there, before turning: +z is backwards. */
  position: Vector3;
  target: Vector3;
}

/**
 * The camera out of doors. It follows her from behind at hen height. On her way out it always
 * looks at the farm. When she heads back, it swings round and looks home.
 */
export class Trail {
  readonly position = new Vector3();
  readonly target = new Vector3();
  /** Where the camera is on its circle around her. 0 looks at the farm, half a turn looks home. */
  turn = 0;
  private turnGoal = 0;
  private turnSpeed = 0;
  private home = false;
  private towards = 0;
  private readonly springs: Record<keyof Goal, Spring>;

  constructor(
    private readonly doorway: Spot,
    private readonly screens: Screen[] = [],
    /** Too tall to stand in or to look over. */
    private readonly walls: Screen['solid'][] = [],
  ) {
    const { about, position, target } = this.goal(doorway, { x: 0, z: 0 }, 0);
    this.springs = { about: new Spring(about, LAG), position: new Spring(position, LAG), target: new Spring(target, LAG) };
    this.place();
  }

  get looksHome(): boolean {
    return this.home;
  }

  /** What will be up the screen once it has finished turning. */
  get up(): Spot {
    return { x: -Math.sin(this.turnGoal), z: -Math.cos(this.turnGoal) };
  }

  /** Looks at the farm again, at once. */
  faceFarm(): void {
    this.home = false;
    this.turn = this.turnGoal = this.turnSpeed = this.towards = 0;
  }

  /**
   * `floor` is how high the ground is where she stands. Returns true at the moment the
   * camera decides to swing round.
   */
  update(maude: Spot, velocity: Spot, floor: number, seconds: number, mayTurn = false): boolean {
    const turned = mayTurn && this.comesTowards(maude, velocity, seconds);
    if (turned) this.swing(maude);
    if (this.home) this.turnGoal = nearest(this.homeward(maude).turn, this.turnGoal);
    // The same soft spring as the rest of the camera, on the angle.
    const pull = 2 / TURN.lag;
    const fade = Math.exp(-pull * seconds);
    const gap = this.turn - this.turnGoal;
    const push = (this.turnSpeed + gap * pull) * seconds;
    this.turnSpeed = (this.turnSpeed - push * pull) * fade;
    this.turn = this.turnGoal + (gap + push) * fade;

    const goal = this.goal(maude, velocity, floor);
    this.springs.about.update(goal.about, seconds);
    this.springs.position.update(goal.position, seconds);
    this.springs.target.update(goal.target, seconds);
    this.place();
    // It lags behind her, and must still go through the door, not through the wall.
    const { x, z } = this.doorway;
    if (!this.home && this.position.z > z - OUTSIDE.away) this.position.x = clamp(this.position.x, x - 0.35, x + 0.35);
    return turned;
  }

  private place(): void {
    const { about, position, target } = this.springs;
    const [sin, cos] = [Math.sin(this.turn), Math.cos(this.turn)];
    for (const [point, { point: from }] of [[this.position, position], [this.target, target]] as const) {
      point.set(about.point.x + from.x * cos + from.z * sin, from.y, about.point.z - from.x * sin + from.z * cos);
    }
  }

  private comesTowards(maude: Spot, velocity: Spot, seconds: number): boolean {
    const speed = Math.hypot(velocity.x, velocity.z);
    const facing = (velocity.x * Math.sin(this.turn) + velocity.z * Math.cos(this.turn)) / Math.max(speed, 1e-6);
    const settled = Math.abs(this.turn - this.turnGoal) < 0.5;
    const clear = this.doorway.z - maude.z > TURN.clearOfDoor;
    this.towards = speed > 0.5 && facing > 0.6 && settled && clear ? this.towards + seconds : 0;
    return this.towards > TURN.after;
  }

  /** Goes round on the side with the most room. */
  private swing(maude: Spot): void {
    this.towards = 0;
    this.home = !this.home;
    const to = this.home ? this.homeward(maude).turn : 0;
    const up = nearest(to, this.turn + Math.PI);
    const down = nearest(to, this.turn - Math.PI);
    const inTheWay = (end: number) => {
      let count = 0;
      for (let i = 1; i < 12; i++) if (this.blocked(maude, lerp(this.turn, end, i / 12), OPEN.back)) count += 1;
      return count;
    };
    // With nothing in the way it passes over the middle of the yard.
    const east = up - this.turn > 0 === Math.cos(this.turn) > 0 ? up : down;
    const west = east === up ? down : up;
    const [first, second] = maude.x < this.doorway.x ? [east, west] : [west, east];
    this.turnGoal = inTheWay(first) <= inTheWay(second) ? first : second;
  }

  /** The best place to look home from: behind her, in line with the door, unless a house stands there. */
  private homeward(maude: Spot): { turn: number; back: number } {
    const { doorway } = this;
    const straight = Math.PI + clamp(-Math.atan2(maude.x - doorway.x, doorway.z - maude.z), -HOME.most, HOME.most);
    // Rather a little closer than a lot to one side, and only then further round.
    for (const leans of HOME.leans) {
      for (const back of HOME.backs) {
        for (let i = 0; i < leans * 2; i++) {
          const turn = straight + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * HOME.lean;
          if (!this.blocked(maude, turn, back)) return { turn, back };
        }
      }
    }
    return { turn: straight, back: HOME.backs[HOME.backs.length - 1] };
  }

  /** Whether a wall stands between her and a camera there. */
  private blocked(maude: Spot, turn: number, back: number): boolean {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    return this.walls.some((wall) => {
      for (let off = 0.8; off <= back + 0.01; off += 0.3) {
        const { x, z } = seenFrom({ x: maude.x + sin * off, z: maude.z + cos * off }, wall, wall.turn);
        // Closer to her than to the wall, she is beside it and not behind it.
        const room = HOME.room * Math.min(1, off / 3);
        if (Math.abs(x) < wall.halfWidth + room && Math.abs(z) < wall.halfDepth + room) return true;
      }
      return false;
    });
  }

  private goal(maude: Spot, velocity: Spot, floor: number): Goal {
    const { doorway } = this;
    const { home } = this;
    const away = doorway.z - maude.z;
    const out = home ? 1 : smoothstep(away, THROUGH.from, THROUGH.to);
    const open = home ? 1 : smoothstep(away, THROUGH.to, OPEN.from);
    const about = new Vector3(lerp(doorway.x, maude.x + velocity.x * LEAD, out), 0, maude.z);

    const height = lerp(lerp(DOORWAY.height, OUTSIDE.height, out), OPEN.height + floor, open);
    const back = home ? this.homeward(maude).back : lerp(THROUGH.to - OUTSIDE.away, OPEN.back, open);
    // Swings up over her, no nearer and no further, when something is in the way.
    const usual = (height - floor - HEAD) / back;
    const slope = Math.max(usual, this.clears(maude, home ? this.turnGoal : 0));
    const level = back * Math.sqrt((1 + usual ** 2) / (1 + slope ** 2));
    const position = new Vector3(
      0,
      slope === usual ? height : floor + HEAD + slope * level,
      home || away >= THROUGH.to ? level : doorway.z + lerp(DOORWAY.back, -OUTSIDE.away, out) - maude.z,
    );

    const { across, height: eyes, away: far } = DOORWAY.looksAt;
    // From a far view to one with her in it, before she can wander off to the side.
    const near = home ? 1 : smoothstep(away, THROUGH.from, THROUGH.to + 1);
    const target = new Vector3(
      across * (1 - out),
      lerp(eyes, lerp(OPEN.looksAtFirst, OPEN.looksAt, open) + floor, near),
      lerp(doorway.z - far - maude.z, -OPEN.ahead * (usual / slope) * (home ? back / OPEN.back : 1), near),
    );
    return { about, position, target };
  }

  /** How steep the view has to be to see her head over whatever stands between her and the camera. */
  private clears(maude: Spot, turn: number): number {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    let steepest = 0;
    for (const { solid, height } of this.screens) {
      for (let off = 0.1; off < OPEN.back; off += 0.1) {
        const { x, z } = seenFrom({ x: maude.x + sin * off, z: maude.z + cos * off }, solid, solid.turn);
        // It starts to rise a little before she disappears.
        const near = 1 - smoothstep(Math.abs(x), solid.halfWidth, solid.halfWidth + 0.8);
        if (near > 0 && Math.abs(z) < solid.halfDepth) steepest = Math.max(steepest, near * Math.min(STEEPEST, (height - HEAD) / off));
      }
    }
    return steepest;
  }
}

/** The same angle, as many whole turns on as it takes to be closest to `to`. */
function nearest(angle: number, to: number): number {
  return angle + Math.round((to - angle) / (Math.PI * 2)) * Math.PI * 2;
}
