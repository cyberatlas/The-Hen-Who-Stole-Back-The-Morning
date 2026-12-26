import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { seenFrom, type Ground, type Spot } from '../../src/core/collide';
import { Steer } from '../../src/core/steer';
import { Trail } from '../../src/core/trail';
import { Walker } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { openYard } from '../../src/rooms/yard/ground';
import { errand, farm } from '../../src/rooms/yard/layout';

const FRAME = 1 / 60;
const door = { x: layout.door.position[0], z: layout.door.position[2] };
const out = (x: number, z: number): Spot => ({ x: door.x + x, z: door.z + z });
const inTheYard = ({ at, turn, halfWidth, halfDepth }: (typeof farm.tooTall)[number]) => ({ kind: 'turned' as const, ...out(...at), turn, halfWidth, halfDepth });
const walls = farm.tooTall.map(inTheYard);
const screens = [farm.woodpile, farm.truck].map((thing) => ({ solid: inTheYard(thing), height: thing.height }));

/** The walls are drawn a little too big, for the snow on the roofs. */
const EAVES = 0.4;

/** The yard with a player in it: the thumb, Maude and the camera, as the game joins them up. */
class Play {
  readonly trail = new Trail(door, screens, walls);
  readonly walker: Walker;
  private readonly steer = new Steer();
  private readonly up = { x: 0, z: -1 };
  private readonly ground: Ground = coopGround();
  private readonly camera = new PerspectiveCamera(40, 1.44, 0.1, 200);
  /** What was seen on the way. */
  readonly worst = { turn: 0, jump: 0, edge: 0, inWall: false };

  constructor(from: Spot) {
    openYard(this.ground, layout.door);
    this.walker = new Walker(from, Math.PI, this.ground, this.up);
    this.trail.update(this.walker.spot, { x: 0, z: 0 }, 0, 60);
  }

  /** Holds the thumb at an angle, clockwise from up, for a while. */
  push(degrees: number | null, seconds: number, each: () => void = () => {}): this {
    const angle = ((degrees ?? 0) * Math.PI) / 180;
    const stick = degrees === null ? { x: 0, y: 0 } : { x: Math.sin(angle), y: Math.cos(angle) };
    for (let i = 0; i < seconds * 60 && this.walker.spot.z < door.z - 0.3; i++) {
      const before = { turn: this.trail.turn, position: this.trail.position.clone() };
      this.walker.move(this.steer.read(stick, this.up), FRAME);
      const { spot, velocity } = this.walker;
      this.trail.update(spot, velocity, this.ground.height!(spot), FRAME, true);
      this.look();
      const turned = Math.abs(Math.atan2(Math.sin(this.trail.turn - before.turn), Math.cos(this.trail.turn - before.turn)));
      this.worst.turn = Math.max(this.worst.turn, turned / FRAME);
      this.worst.jump = Math.max(this.worst.jump, this.trail.position.distanceTo(before.position) / FRAME);
      each();
    }
    return this;
  }

  private look(): void {
    const { position, target } = this.trail;
    const [dx, dz] = [target.x - position.x, target.z - position.z];
    this.up.x = dx / Math.hypot(dx, dz);
    this.up.z = dz / Math.hypot(dx, dz);
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    const { spot } = this.walker;
    const seen = new Vector3(spot.x, this.ground.height!(spot) + 0.45, spot.z).project(this.camera);
    this.worst.edge = Math.max(this.worst.edge, Math.abs(seen.x), Math.abs(seen.y));
    for (const wall of walls) {
      const { x, z } = seenFrom(position, wall, wall.turn);
      // In the doorway it stands in the coop, where it belongs.
      const doorway = Math.abs(position.x - door.x) < 0.5 && position.z > door.z - 0.8;
      if (!doorway && Math.abs(x) < wall.halfWidth - EAVES && Math.abs(z) < wall.halfDepth - EAVES) this.worst.inWall = true;
    }
  }

  /** The angle between where she walks and where the camera looks, in degrees. */
  get astray(): number {
    const { velocity } = this.walker;
    return (Math.acos((velocity.x * this.up.x + velocity.z * this.up.z) / Math.hypot(velocity.x, velocity.z)) * 180) / Math.PI;
  }
}

describe('the camera in the yard', () => {
  it('stays behind her on the way out, and a step back hardly moves it', () => {
    const play = new Play(out(0, -4)).push(0, 3);
    expect(play.trail.turn).toBeCloseTo(0);
    play.push(180, 0.25).push(null, 1);
    expect(Math.abs(play.trail.turn)).toBeLessThan(0.15);
  });
  it('comes round when she walks home on one held push, and she keeps to her way', () => {
    for (const x of [-4, 0, 1.8]) {
      const play = new Play(out(x, -13));
      let blind = 0;
      play.push(180, 2.6, () => (blind += play.astray > 90 ? FRAME : 0));
      expect(blind).toBeLessThan(1.3);
      expect(play.astray).toBeLessThan(30);
      expect(play.trail.looksHome).toBe(true);
      expect(play.walker.velocity.z).toBeGreaterThan(1.8);
    }
  });
  it('keeps her in the picture when she turns for home right by the door', () => {
    for (const away of [-3, -3.8, -4.4]) expect(new Play(out(0, away)).push(180, 3).worst.edge).toBeLessThan(1.1);
    // Nearer still she starts low in the picture, and rises into it.
    const near = new Play(out(0, -2.3)).push(180, 0.8);
    near.worst.edge = 0;
    expect(near.push(180, 1).worst.edge).toBeLessThan(0.9);
  });
  it('keeps looking at a stage while she goes back and forth in front of it', () => {
    const [x, z] = errand.washing.at;
    const { turn } = errand.washing;
    const trail = new Trail(door, screens, walls);
    const at = (deep: number): Spot => out(x + Math.sin(turn) * deep, z + Math.cos(turn) * deep);
    trail.update(at(5), { x: 0, z: 0 }, 0, 60);
    let deep = 5;
    let way = -1;
    let furthest = 0;
    for (let time = 0; time < 16; time += FRAME) {
      deep += way * 1.9 * FRAME;
      if (deep < 1.8) way = 1;
      if (deep > 5) way = -1;
      trail.update(at(deep), { x: Math.sin(turn) * way * 1.9, z: Math.cos(turn) * way * 1.9 }, 0, FRAME, true, turn);
      if (time > 3) furthest = Math.max(furthest, Math.abs(trail.turn - turn));
    }
    expect(furthest).toBeLessThan(0.1);
  });
  it('is only drawn along when she walks to one side', () => {
    const play = new Play(out(-2, -7)).push(90, 0.8);
    expect(Math.abs(play.trail.turn)).toBeLessThan(0.65);
    play.push(90, 1.6);
    expect(play.walker.velocity.x).toBeGreaterThan(1.8);
    expect(play.astray).toBeLessThan(60);
    expect(play.worst.turn).toBeLessThan(1);
  });
  it('never whips round, jumps, loses her or goes through a house, wherever a busy thumb takes her', () => {
    const starts = [out(0, -4), out(-7.4, -20.6), out(-5, -15), out(1, -13), out(9, -8), out(-10, -9), out(-4.8, -12.4), out(-2.6, -19.4)];
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const from of starts) {
      for (let run = 0; run < 6; run++) {
        const play = new Play(from);
        for (let i = 0; i < 14; i++) play.push(random() < 0.15 ? null : random() * 360, 0.3 + random() * 1.8);
        const { turn, jump, edge, inWall } = play.worst;
        const where = JSON.stringify({ from, run, turn, jump, edge });
        expect(inWall, where).toBe(false);
        expect(turn, where).toBeLessThan(2.4);
        expect(jump, where).toBeLessThan(18);
        expect(edge, where).toBeLessThan(1.1);
      }
    }
  });
});

describe('a push while the camera comes round', () => {
  const farmward = { x: 0, z: -1 };
  const home = { x: 0, z: 1 };
  const at = (degrees: number) => ({ x: Math.sin((degrees * Math.PI) / 180), y: Math.cos((degrees * Math.PI) / 180) });
  /** Where a push goes, on the ground. */
  const way = ({ x, y }: { x: number; y: number }, up: Spot) => ({ x: up.x * y - up.z * x, z: up.z * y + up.x * x });

  it('keeps taking her the same way until it is let go', () => {
    const steer = new Steer();
    const before = way(steer.read(at(200), farmward), farmward);
    const after = way(steer.read(at(200), home), home);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.z).toBeCloseTo(before.z);
    steer.read({ x: 0, y: 0 }, home);
    expect(way(steer.read(at(0), home), home).z).toBeCloseTo(1);
  });
  it('lets the thumb slide back up either way without turning her round', () => {
    for (const side of [1, -1]) {
      const steer = new Steer();
      steer.read(at(180), farmward);
      steer.read(at(180), home);
      for (let angle = 180; angle >= 0; angle -= 5) expect(way(steer.read(at(angle * side), home), home).z).toBeGreaterThan(-0.3);
      expect(way(steer.read(at(0), home), home).z).toBeCloseTo(1);
    }
  });
  it('does not mind a trembling thumb', () => {
    const steer = new Steer();
    steer.read(at(180), farmward);
    for (let i = 0; i < 200; i++) steer.read(at(180 + (i % 2 ? 5 : -5)), home);
    expect(way(steer.read(at(180), home), home).z).toBeCloseTo(1);
  });
  it('means something new when another key is pressed', () => {
    const steer = new Steer();
    steer.read(at(180), farmward);
    steer.read(at(180), home);
    expect(way(steer.read(at(0), home), home).z).toBeCloseTo(1);
  });
});
