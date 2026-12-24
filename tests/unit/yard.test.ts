import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { placedAt, seenFrom, settle, type Spot } from '../../src/core/collide';
import { Trail } from '../../src/core/trail';
import { buildLantern } from '../../src/light/lantern';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { openYard } from '../../src/rooms/yard/ground';
import { farm } from '../../src/rooms/yard/layout';
import { Tracks } from '../../src/rooms/yard/tracks';

const FRAME = 1 / 60;
const door = { x: layout.door.position[0], z: layout.door.position[2] };
const NORTH = { x: 0, z: -1 };

function yard() {
  const ground = coopGround();
  openYard(ground, layout.door);
  return ground;
}
/** Measured from the doorway, like the yard's own data. */
const out = (x: number, z: number): Spot => ({ x: door.x + x, z: door.z + z });

/** Everywhere she can get to from the coop, on a fine grid. */
function reachable(): Set<string> {
  const ground = yard();
  const STEP = 0.1;
  const seen = new Set<string>();
  const next: [number, number][] = [[0, -10]];
  while (next.length) {
    const [i, j] = next.pop()!;
    const key = `${i},${j}`;
    if (seen.has(key)) continue;
    const at = out(i * STEP, j * STEP);
    const free = settle(at, BODY_RADIUS, ground);
    if (Math.hypot(free.x - at.x, free.z - at.z) > 1e-6) continue;
    seen.add(key);
    next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return seen;
}

describe('the yard', () => {
  const places = reachable();
  const canReach = (x: number, z: number) => places.has(`${Math.round(x * 10)},${Math.round(z * 10)}`);

  it('can be walked from the coop to the porch, round the woodpile and up to the truck', () => {
    expect(canReach(0, 2)).toBe(true);
    expect(canReach(-7.4, -20.6)).toBe(true);
    const [woodX, woodZ] = farm.woodpile.at;
    expect(canReach(woodX, woodZ - 1.3)).toBe(true);
    expect(canReach(woodX, woodZ + 1.3)).toBe(true);
    expect(canReach(2.2, -14.9)).toBe(true);
  });
  it('ends at the fence, and has no way through the house, the truck or the snow beside the coop', () => {
    for (const key of places) {
      const [x, z] = key.split(',').map((n) => Number(n) / 10);
      expect(x).toBeGreaterThan(farm.fence.runs[0][0][0]);
      expect(x).toBeLessThan(farm.fence.runs[3][0][0]);
      expect(z).toBeGreaterThan(-21.8);
      if (x > -3.4) expect(z).toBeGreaterThan(farm.fence.gate.from[1]);
      // Against the outside of the coop there is only the step.
      if (z > -2.7 && z < -0.3) expect(Math.abs(x)).toBeLessThan(0.3);
    }
    const [x, z] = farm.truck.at;
    expect(canReach(x, z)).toBe(false);
    expect(canReach(x + 2, z - 3)).toBe(false);
  });
  it('leads her home when she walks straight back a little to either side of the door', () => {
    for (const from of [out(-2.6, -7), out(2.6, -7)]) {
      const maude = new Hen({ ...from, heading: 0 }, yard(), NORTH);
      for (let i = 0; i < 60 * 9; i++) maude.update({ x: 0, y: -1 }, FRAME);
      expect(maude.state().z).toBeGreaterThan(door.z);
    }
  });
  it('lifts her onto the step and the porch without a jump', () => {
    const { height } = yard();
    const [hx, hz] = farm.house.at;
    const walk = [out(0, 0.5), out(0, -6), ...[4, 0.3].map((z) => placedAt({ x: 0, z }, out(hx, hz), farm.house.turn))];
    for (const [from, to] of [[walk[0], walk[1]], [walk[2], walk[3]]]) {
      let last = height!(from);
      for (let i = 1; i <= 300; i++) {
        const now = height!({ x: from.x + ((to.x - from.x) * i) / 300, z: from.z + ((to.z - from.z) * i) / 300 });
        expect(Math.abs(now - last)).toBeLessThan(0.03);
        last = now;
      }
    }
    expect(height!(walk[3])).toBeGreaterThan(height!(walk[2]) + 0.2);
  });
  it('lets her put the lantern down in the snow and take it up again', () => {
    const ground = yard();
    const at = out(-6, -13);
    const lantern = buildLantern({ position: [at.x, ground.height!(at) + 0.5, at.z + 0.7], turn: 0 });
    const maude = new Hen({ ...at, heading: 0 }, ground, NORTH, [lantern.prop]);
    const peck = () => {
      maude.update({ x: 0, y: 0 }, FRAME, true);
      for (let i = 0; i < 60; i++) maude.update({ x: 0, y: 0 }, FRAME);
    };
    peck();
    expect(maude.holding).toBe('lantern');
    peck();
    expect(maude.holding).toBeNull();
    expect(lantern.group.position.y).toBeCloseTo(ground.height!(lantern.prop.spot) + 0.5, 1);
    peck();
    expect(maude.holding).toBe('lantern');
  });
  it('turns spots round and back again', () => {
    const [foot, spot] = [{ x: 3, z: -2 }, { x: 1.2, z: 0.4 }];
    const back = seenFrom(placedAt(spot, foot, 0.7), foot, 0.7);
    expect(back.x).toBeCloseTo(spot.x);
    expect(back.z).toBeCloseTo(spot.z);
  });
});

describe('the camera out of doors', () => {
  const still = { x: 0, z: 0 };
  const { at, turn, halfWidth, halfDepth, height } = farm.woodpile;
  const woodpile = { solid: { kind: 'turned', ...out(...at), halfWidth, halfDepth, turn } as const, height };

  it('goes through the doorway, never through the wall, and never jumps', () => {
    const trail = new Trail(door, [woodpile]);
    const spots: [Spot, Spot, number][] = [
      [out(0, 0), out(0, -4), 0], [out(0, -4), out(-6, -5.4), 0], [out(-6, -5.4), out(-3.5, -11), 0],
      [out(-3.5, -11), out(3, -5), 0], [out(3, -5), out(0, -3), 0], [out(0, -3), out(0, 0), 0],
    ];
    const last = trail.position.clone();
    for (const [from, to] of spots) {
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const seconds = Math.hypot(dx, dz) / 1.9;
      for (let t = 0; t < seconds; t += FRAME) {
        const share = t / seconds;
        trail.update({ x: from.x + dx * share, z: from.z + dz * share }, { x: dx / seconds, z: dz / seconds }, 0, FRAME);
        expect(trail.position.distanceTo(last)).toBeLessThan(0.2);
        last.copy(trail.position);
        if (Math.abs(trail.position.z - door.z) < 0.2) {
          expect(Math.abs(trail.position.x - door.x)).toBeLessThan(0.45);
          expect(trail.position.y).toBeLessThan(1.75);
        }
      }
    }
  });
  it('rises to see her behind the woodpile, no further away than usual', () => {
    const trail = new Trail(door, [woodpile]);
    trail.update(out(1, -11), still, 0, 60);
    const usual = trail.position.clone();
    trail.update(out(at[0], at[1] - 1.1), still, 0, 60);
    expect(trail.position.y).toBeGreaterThan(usual.y + 1.5);
    const her = new Vector3(door.x + at[0], 0.55, door.z + at[1] - 1.1);
    expect(trail.position.distanceTo(her)).toBeLessThan(7);
  });
});

describe('her footprints', () => {
  it('come only from a foot landing, one each', () => {
    const tracks = new Tracks(() => 0, ({ z }) => z < 0);
    for (let z = 1; z > -2.7; z -= 0.05) tracks.update({ x: 0, z }, Math.PI);
    expect(tracks.count).toBe(0);
    tracks.press({ x: 0.1, z: -1 }, Math.PI, 'left');
    tracks.press({ x: -0.1, z: -1.4 }, Math.PI, 'right');
    expect(tracks.count).toBe(2);
  });
});
