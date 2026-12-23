import { describe, expect, it } from 'vitest';
import { Follow } from '../../src/core/follow';

const wide = { minX: -99, maxX: 99, minZ: -99, maxZ: 99 };
const still = { x: 0, z: 0 };

describe('the camera', () => {
  it('arrives without swinging past', () => {
    const follow = new Follow({ x: 0, z: 0 }, 0.5, wide);
    let last = 0;
    for (let i = 0; i < 240; i++) {
      follow.update({ x: 3, z: 0 }, still, 1 / 60);
      expect(follow.target.x).toBeGreaterThanOrEqual(last - 1e-9);
      expect(follow.target.x).toBeLessThanOrEqual(3 + 1e-9);
      last = follow.target.x;
    }
    expect(last).toBeCloseTo(3, 3);
  });
  it('moves the same whatever the frame rate', () => {
    const [fast, slow] = [120, 30].map((rate) => {
      const follow = new Follow({ x: 0, z: 0 }, 0.5, wide);
      for (let i = 0; i < rate / 2; i++) follow.update({ x: 3, z: 1 }, still, 1 / rate);
      return follow.target;
    });
    expect(fast.x).toBeCloseTo(slow.x, 5);
    expect(fast.z).toBeCloseTo(slow.z, 5);
  });
  it('stops short of the walls', () => {
    const follow = new Follow({ x: 0, z: 0 }, 0.5, { minX: -1, maxX: 1, minZ: -2, maxZ: 2 });
    for (let i = 0; i < 300; i++) follow.update({ x: 9, z: -9 }, still, 1 / 60);
    expect(follow.target.x).toBeCloseTo(1, 3);
    expect(follow.target.z).toBeCloseTo(-2, 3);
  });
});
