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

/**
 * How it comes round behind her, in radians a second. Walking sideways only draws it along. Coming
 * towards it for a moment makes it turn right round, no faster than a hand could carry a camera.
 */
const TURN = { drawn: 0.5, round: 2.3, slowsWithin: 1.2, commitsBeyond: 1.9, after: 0.2, done: 0.12, ease: 0.24 };
/**
 * Near a wall. It keeps `spare` clear of it, doesn't turn to where it has less than `least` behind her, and turns
 * away at `leaves` radians a second if it ends up there. For each unit it is short of, it rises and looks lower.
 */
const ROOM = { spare: 0.6, least: 2.6, rises: 0.14, looksLower: 0.24, lookAside: 0.3, leaves: 2.3, porch: 3.3 };
/** How firmly it settles on a stage, and how fast it turns there at most, in radians a second. */
const STAGE = { pull: 1.5, most: 0.9 };
/** Closer to the door than this, on her way out, it is still in the doorway and can't turn. */
const CLEAR_OF_DOOR = 4.2;
/** Turning for home before that, she would walk out under it. After a moment it backs into the coop and keeps her in view. */
const BACKS_IN = { after: 0, by: 0.5, keeps: 3.1, looksAt: { height: 0.7, ahead: 2 } };

const { lerp, smoothstep, clamp } = MathUtils;

interface Goal {
  /** The spot on the ground that it all turns about. */
  about: Vector3;
  /** From there, before turning: +z is backwards. */
  position: Vector3;
  target: Vector3;
}

/**
 * The camera out of doors. It follows her from behind at hen height, and drifts round after
 * her, so that she always walks into the picture. It never goes through a house.
 */
export class Trail {
  readonly position = new Vector3();
  readonly target = new Vector3();
  /** Where the camera is on its circle around her. 0 looks at the farm, half a turn looks home. */
  turn = 0;
  /** True once it has come more than halfway round towards home, until it is nearly back. */
  looksHome = false;
  private turnSpeed = 0;
  /** She is walking towards it, so it is on its way right round, on this side. */
  private round: 1 | -1 | null = null;
  private towards = 0;
  /** Seconds she has been walking home, while it still looks out of the door. */
  private homeward = 0;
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

  /** Looks at the farm again, at once. */
  faceFarm(): void {
    this.looksHome = false;
    this.turn = this.turnSpeed = this.towards = this.homeward = 0;
    this.round = null;
  }

  /**
   * `floor` is how high the ground is where she stands. `stage` is a turn to keep to, for a place
   * where she goes back and forth in front of something she has to see.
   */
  update(maude: Spot, velocity: Spot, floor: number, seconds: number, mayTurn = false, stage: number | null = null): void {
    this.comeRound(maude, velocity, seconds, mayTurn, stage);
    if (Math.abs(velocity.z) > 0.5) this.homeward = clamp(this.homeward + Math.sign(velocity.z) * seconds, 0, BACKS_IN.by);
    const goal = this.goal(maude, velocity, floor);
    this.springs.about.update(goal.about, seconds);
    this.springs.position.update(goal.position, seconds);
    this.springs.target.update(goal.target, seconds);
    this.place();
    // It lags behind her, and must still go through the door, not through the wall.
    const { x, z } = this.doorway;
    const inLine = 1 - smoothstep(Math.abs(this.springs.about.point.x - x), 0.6, 1.4);
    // Well clear of the door it is free to swing, and mustn't be pulled back.
    const near = 1 - smoothstep(z - maude.z, CLEAR_OF_DOOR, CLEAR_OF_DOOR + 1);
    const through = near * inLine * this.inDoorway * smoothstep(this.position.z, z - OUTSIDE.away - 0.7, z - OUTSIDE.away);
    this.position.x = lerp(this.position.x, clamp(this.position.x, x - 0.35, x + 0.35), through);
  }

  /** 1 while it looks straight out at the farm, as from the doorway, and 0 once it has turned to one side. */
  private get inDoorway(): number {
    return 1 - smoothstep(Math.acos(clamp(Math.cos(this.turn), -1, 1)), 0.1, 0.6);
  }

  private place(): void {
    const { about, position, target } = this.springs;
    const [sin, cos] = [Math.sin(this.turn), Math.cos(this.turn)];
    for (const [point, { point: from }] of [[this.position, position], [this.target, target]] as const) {
      point.set(about.point.x + from.x * cos + from.z * sin, from.y, about.point.z - from.x * sin + from.z * cos);
    }
  }

  private comeRound(maude: Spot, velocity: Spot, seconds: number, mayTurn: boolean, stage: number | null): void {
    const speed = Math.hypot(velocity.x, velocity.z);
    const free = mayTurn && (this.doorway.z - maude.z > CLEAR_OF_DOOR || this.inDoorway === 0);
    let wanted = 0;
    if (free && stage !== null) {
      this.round = null;
      this.towards = 0;
      wanted = clamp(wrap(stage - this.turn) * STAGE.pull, -STAGE.most, STAGE.most);
    } else if (free && speed > 0.3) {
      // Behind her is where she comes from.
      const gap = wrap(Math.atan2(-velocity.x, -velocity.z) - this.turn);
      const wide = Math.abs(gap);
      const facing = wide > TURN.commitsBeyond;
      this.towards = facing ? this.towards + seconds : 0;
      if (this.towards > TURN.after) this.round ??= this.roomierSide(maude, gap);
      if (wide < TURN.done) this.round = null;
      // Straight towards it, either side is as near. It keeps to the one it chose.
      const way = this.round !== null && facing ? this.round : Math.sign(gap);
      wanted = way * (this.round === null ? (facing ? 0 : TURN.drawn * wide) : TURN.round * Math.min(1, wide / TURN.slowsWithin)) * Math.min(1, speed / 1.5);
      // With a house behind her it waits, until she has walked clear.
      const next = this.turn + Math.sign(wanted) * ROOM.lookAside;
      if (this.room(maude, next) < Math.min(ROOM.least, this.room(maude, this.turn))) wanted = 0;
    } else {
      this.round = null;
      this.towards = 0;
    }
    if (free) {
      const soon = { x: maude.x + velocity.x, z: maude.z + velocity.z };
      if (Math.min(this.room(maude, this.turn), this.room(soon, this.turn)) < ROOM.least) wanted = this.wayOut([maude, soon]) * ROOM.leaves;
    }
    const ease = 1 - Math.exp(-seconds / TURN.ease);
    this.turnSpeed += (wanted - this.turnSpeed) * ease;
    this.turn = wrap(this.turn + this.turnSpeed * seconds);
    const cos = Math.cos(this.turn);
    this.looksHome = this.looksHome ? cos < 0.85 : cos < 0;
  }

  /** The side to turn to when a wall has come up behind it. */
  private wayOut(spots: Spot[]): number {
    for (let off = 0.15; off < Math.PI; off += 0.15) {
      for (const side of this.turnSpeed < 0 ? [-1, 1] : [1, -1]) {
        if (spots.every((spot) => this.room(spot, this.turn + side * off) >= ROOM.least)) return side;
      }
    }
    return 0;
  }

  /** Which way round to go when she comes straight at it: past the fewest walls, or else the shorter way. */
  private roomierSide(maude: Spot, gap: number): 1 | -1 {
    const reach = (way: number) => {
      let steps = 0;
      while (steps < 10 && this.room(maude, this.turn + way * (steps + 1) * 0.3) >= ROOM.least) steps += 1;
      return steps;
    };
    const near = gap < 0 ? -1 : 1;
    return reach(-near) > reach(near) ? (near === 1 ? -1 : 1) : near;
  }

  /** How far behind her the camera can stand before a wall is in the way. `porch` is how deep under a roof's edge she may be. */
  private room(maude: Spot, turn: number, porch: number = ROOM.porch): number {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    let room = OPEN.back;
    for (const wall of this.walls) {
      const from = seenFrom(maude, wall, wall.turn);
      const to = seenFrom({ x: maude.x + sin, z: maude.z + cos }, wall, wall.turn);
      const [enters, leaves] = crossing(from, { x: to.x - from.x, z: to.z - from.z }, wall.halfWidth + ROOM.spare, wall.halfDepth + ROOM.spare);
      if (leaves < 0 || enters > leaves) continue;
      // Up on the porch she is under the roof's edge. The camera looks in from beyond it.
      if (enters < 0 && leaves < porch) continue;
      room = Math.min(room, Math.max(0, enters));
    }
    return room;
  }

  private goal(maude: Spot, velocity: Spot, floor: number): Goal {
    const { doorway } = this;
    const away = doorway.z - maude.z;
    // Two ways to stand, and a smooth change between them: as it came out of the door, and freely in the yard.
    const door = this.inDoorway;
    const out = lerp(1, smoothstep(away, THROUGH.from, THROUGH.to), door);
    const open = lerp(1, smoothstep(away, THROUGH.to, OPEN.from), door);
    // A little ahead of her, whichever way she goes, so she doesn't run out of the picture.
    const about = new Vector3(lerp(doorway.x, maude.x + velocity.x * LEAD, out), 0, maude.z + velocity.z * LEAD * (1 - door));

    const room = this.whisker(maude, velocity);
    const height = lerp(lerp(DOORWAY.height, OUTSIDE.height, out), OPEN.height + floor, open) + (1 - door) * (OPEN.back - room) * ROOM.rises;
    const back = lerp(room, lerp(THROUGH.to - OUTSIDE.away, OPEN.back, open), door);
    // Swings up over her, no nearer and no further, when something is in the way.
    const usual = (height - floor - HEAD) / back;
    const slope = Math.max(usual, this.clears(maude, this.turn));
    const level = back * Math.sqrt((1 + usual ** 2) / (1 + slope ** 2));
    const inside = doorway.z + lerp(DOORWAY.back, -OUTSIDE.away, out) - maude.z;
    const position = new Vector3(
      0,
      slope === usual ? height : floor + HEAD + slope * level,
      away >= THROUGH.to ? level : lerp(level, inside, door),
    );
    const backsIn = door * smoothstep(this.homeward, BACKS_IN.after, BACKS_IN.by) * (1 - smoothstep(away, CLEAR_OF_DOOR, CLEAR_OF_DOOR + 1));
    position.y = lerp(position.y, Math.min(position.y, DOORWAY.height), backsIn);
    position.z = lerp(position.z, Math.max(position.z, BACKS_IN.keeps), backsIn);

    const { across, height: eyes, away: far } = DOORWAY.looksAt;
    // From a far view to one with her in it, before she can wander off to the side.
    const near = lerp(1, smoothstep(away, THROUGH.from, THROUGH.to + 1), door);
    const target = new Vector3(
      across * (1 - out),
      lerp(eyes, lerp(OPEN.looksAtFirst, OPEN.looksAt, open) + floor - (1 - door) * (OPEN.back - room) * ROOM.looksLower, near),
      lerp(doorway.z - far - maude.z, -OPEN.ahead * (usual / slope) * lerp(back / OPEN.back, 1, door), near),
    );
    target.y = lerp(target.y, BACKS_IN.looksAt.height + floor, backsIn);
    target.z = lerp(target.z, -BACKS_IN.looksAt.ahead, backsIn);
    return { about, position, target };
  }

  /** The room it will have in a moment, so it draws in before it meets a wall. */
  private whisker(maude: Spot, velocity: Spot): number {
    const soon = { x: maude.x + velocity.x * 0.5, z: maude.z + velocity.z * 0.5 };
    // Under a roof, drawing in would only bring it under there too. It stays out past the edge while it turns away.
    const room = (spot: Spot, turn: number) => this.room(spot, turn, OPEN.back - ROOM.spare);
    let least = Math.min(room(maude, this.turn), room(soon, this.turn));
    for (const ahead of [0.2, 0.4, 0.6]) least = Math.min(least, room(soon, this.turn + this.turnSpeed * ahead));
    return Math.max(1.6, least);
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

/** The same angle, between half a turn back and half a turn on. */
function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Where a line enters and leaves a box about the origin, in lengths of `way`. It misses if it enters after it leaves. */
function crossing(from: Spot, way: Spot, halfWidth: number, halfDepth: number): [number, number] {
  let [enters, leaves] = [-Infinity, Infinity];
  for (const [at, step, half] of [[from.x, way.x, halfWidth], [from.z, way.z, halfDepth]]) {
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(at) > half) return [1, 0];
      continue;
    }
    const [a, b] = [(-half - at) / step, (half - at) / step];
    enters = Math.max(enters, Math.min(a, b));
    leaves = Math.min(leaves, Math.max(a, b));
  }
  return [enters, leaves];
}
