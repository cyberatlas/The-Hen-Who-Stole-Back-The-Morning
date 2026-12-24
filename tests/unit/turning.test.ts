import { describe, expect, it } from 'vitest';
import type { Spot } from '../../src/core/collide';
import { Steer } from '../../src/core/steer';
import { Trail } from '../../src/core/trail';

const door = { x: 1.8, z: -4 };
const FRAME = 1 / 60;

/** Walks her at a steady pace, and says how often the camera decided to swing round. */
function walk(trail: Trail, from: Spot, velocity: Spot, seconds: number): { spot: Spot; swings: number } {
  const spot = { ...from };
  let swings = 0;
  for (let i = 0; i < seconds * 60; i++) {
    spot.x += velocity.x * FRAME;
    spot.z += velocity.z * FRAME;
    if (trail.update(spot, velocity, 0, FRAME, swings === 0)) swings += 1;
  }
  return { spot, swings };
}
const at = (trail: Trail, spot: Spot) => {
  trail.faceFarm();
  trail.update(spot, { x: 0, z: 0 }, 0, 60);
};

describe('the camera when she turns back', () => {
  it('stays behind her on the way out and on a step or two back', () => {
    const trail = new Trail(door);
    at(trail, { x: 1.8, z: -9 });
    expect(walk(trail, { x: 1.8, z: -9 }, { x: 0, z: -1.9 }, 3).swings).toBe(0);
    expect(walk(trail, { x: 1.8, z: -14 }, { x: 0, z: 1.9 }, 0.3).swings).toBe(0);
    expect(walk(trail, { x: 1.8, z: -14 }, { x: 1.9, z: 0 }, 2).swings).toBe(0);
    expect(trail.looksHome).toBe(false);
  });
  it('swings round behind her, so that the door is ahead', () => {
    for (const x of [-4, 1.8, 8]) {
      const trail = new Trail(door);
      at(trail, { x, z: -17 });
      const { spot, swings } = walk(trail, { x, z: -17 }, { x: 0, z: 1.9 }, 2.6);
      expect(swings).toBe(1);
      expect(trail.looksHome).toBe(true);
      const [aheadX, aheadZ] = [trail.target.x - trail.position.x, trail.target.z - trail.position.z];
      const [doorX, doorZ] = [door.x - trail.position.x, door.z - trail.position.z];
      const angle = Math.acos((aheadX * doorX + aheadZ * doorZ) / (Math.hypot(aheadX, aheadZ) * Math.hypot(doorX, doorZ)));
      expect(angle).toBeLessThan(0.35);
      expect(trail.position.z).toBeLessThan(spot.z - 2);
    }
  });
  it('swings back when she sets out again', () => {
    const trail = new Trail(door);
    at(trail, { x: 1.8, z: -17 });
    const { spot } = walk(trail, { x: 1.8, z: -17 }, { x: 0, z: 1.9 }, 2);
    expect(walk(trail, spot, { x: 0, z: -1.9 }, 2.5).swings).toBe(1);
    expect(trail.looksHome).toBe(false);
    expect(Math.cos(trail.turn)).toBeCloseTo(1, 1);
  });
  it('does not stand in a house', () => {
    const wall = { kind: 'turned' as const, x: 1.8, z: -23, turn: 0, halfWidth: 3, halfDepth: 2.5 };
    const trail = new Trail(door, [], [wall]);
    at(trail, { x: 1.8, z: -19 });
    const { spot } = walk(trail, { x: 1.8, z: -19 }, { x: 0, z: 1.2 }, 2.5);
    const inside = Math.abs(trail.position.x - wall.x) < wall.halfWidth && Math.abs(trail.position.z - wall.z) < wall.halfDepth;
    expect(trail.looksHome).toBe(true);
    expect(inside).toBe(false);
    expect(Math.hypot(trail.position.x - spot.x, trail.position.z - spot.z)).toBeGreaterThan(2);
  });
});

describe('a push while the camera swings round', () => {
  const farm = { x: 0, z: -1 };
  const home = { x: 0, z: 1 };
  const way = ({ push, up }: ReturnType<Steer['read']>) => ({ x: up.x * push.y - up.z * push.x, z: up.z * push.y + up.x * push.x });

  it('keeps taking her the same way until it is let go', () => {
    const steer = new Steer();
    const down = { x: 0.3, y: -0.9 };
    const before = way(steer.read(down, farm));
    steer.hold(down, home);
    const after = way(steer.read(down, { x: 1, z: 0 }));
    expect(after.x).toBeCloseTo(before.x);
    expect(after.z).toBeCloseTo(before.z);
    // A lean to the right goes to the right of the new picture, which is the other side of the yard.
    expect(way(steer.read({ x: 0.5, y: -0.86 }, home)).x).toBeLessThan(after.x);
    // Let go, and up is up the screen again.
    steer.read({ x: 0, y: 0 }, home);
    expect(steer.holding).toBe(false);
    expect(way(steer.read({ x: 0, y: 1 }, home)).z).toBeCloseTo(1);
  });
  it('means something new as soon as it points elsewhere', () => {
    const steer = new Steer();
    steer.read({ x: 0, y: -1 }, farm);
    steer.hold({ x: 0, y: -1 }, home);
    expect(way(steer.read({ x: 0, y: 1 }, home)).z).toBeCloseTo(1);
    expect(steer.holding).toBe(false);
  });
});
