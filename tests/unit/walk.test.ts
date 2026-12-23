import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { settle } from '../../src/core/collide';
import { dragToPush, keysToPush, STICK_REACH } from '../../src/core/input';
import { CHOSEN, designs } from '../../src/puppet/designs';
import { buildMaudeForRoom } from '../../src/puppet/maude';
import { effortAt, maudePose, Poser, STRIDE } from '../../src/puppet/poses';
import { POSES_PER_SECOND, Stepper } from '../../src/puppet/stepper';
import { BODY_RADIUS, turnBetween, WALK_SPEED, Walker } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';

const FRAME = 1 / 60;
const NORTH = { x: 0, z: -1 };
const open = { bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, solids: [] };

describe('pushing', () => {
  it('is no faster on a diagonal', () => {
    const push = keysToPush(['KeyW', 'ArrowRight']);
    expect(Math.hypot(push.x, push.y)).toBeCloseTo(1);
  });
  it('counts W and the up arrow once, and opposite keys cancel', () => {
    expect(keysToPush(['KeyW', 'ArrowUp'])).toEqual({ x: 0, y: 1 });
    expect(keysToPush(['KeyA', 'KeyD'])).toEqual({ x: 0, y: 0 });
  });
  it('grows with the thumb, ignores a resting one, and stops at full', () => {
    expect(dragToPush(3, 3)).toEqual({ x: 0, y: 0 });
    expect(dragToPush(0, -20).y).toBeGreaterThan(0);
    expect(dragToPush(0, -20).y).toBeLessThan(1);
    expect(dragToPush(STICK_REACH * 4, 0).x).toBeCloseTo(1);
  });
});

describe('stepping', () => {
  it('shows 12 poses in a second, whatever the frame rate', () => {
    for (const rate of [30, 60, 120]) {
      const stepper = new Stepper();
      for (let i = 0; i < rate; i++) stepper.tick(1 / rate);
      expect(stepper.pose).toBe(12);
    }
  });
});

describe('walking', () => {
  it('goes the way the player pushes on screen', () => {
    const walker = new Walker({ x: 0, z: 0 }, 0, open, NORTH);
    for (let i = 0; i < 60; i++) walker.move({ x: 0, y: 1 }, FRAME);
    expect(walker.spot.z).toBeLessThan(-1.5);
    expect(walker.spot.x).toBeCloseTo(0);
    expect(walker.speed).toBeCloseTo(WALK_SPEED, 1);
    for (let i = 0; i < 60; i++) walker.move({ x: 1, y: 0 }, FRAME);
    expect(walker.spot.x).toBeGreaterThan(1.5);
    expect(turnBetween(walker.heading, Math.PI / 2)).toBeCloseTo(0, 1);
  });
  it('answers within a tenth of a second and stops as soon', () => {
    const walker = new Walker({ x: 0, z: 0 }, 0, open, NORTH);
    for (let i = 0; i < 6; i++) walker.move({ x: 0, y: 1 }, FRAME);
    expect(walker.speed).toBeGreaterThan(WALK_SPEED * 0.6);
    for (let i = 0; i < 30; i++) walker.move({ x: 0, y: 0 }, FRAME);
    expect(walker.speed).toBe(0);
  });
  it('turns the short way round', () => {
    expect(turnBetween(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
  });
});

describe('the coop floor', () => {
  const ground = coopGround();
  const clear = (x: number, z: number) => {
    const spot = settle({ x, z }, BODY_RADIUS, ground);
    return Math.hypot(spot.x - x, spot.z - z) < 1e-6;
  };

  it('lets Maude start where the layout puts her', () => {
    expect(clear(layout.maude.x, layout.maude.z)).toBe(true);
  });
  it('lets her stand at the door latch and at the lantern', () => {
    expect(clear(layout.door.position[0], -3.6)).toBe(true);
    expect(clear(layout.lanternPeg[0], -3.6)).toBe(true);
  });
  it('never lets her through furniture or off the floor, whichever way she pushes', () => {
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const walker = new Walker(layout.maude, 0, ground, NORTH);
      for (let step = 0; step < 300; step++) walker.move({ x: Math.cos(angle), y: Math.sin(angle) }, FRAME);
      expect(settle(walker.spot, BODY_RADIUS, ground), `pushing at ${angle}`).toEqual({ x: expect.closeTo(walker.spot.x), z: expect.closeTo(walker.spot.z) });
    }
  });
  it('lets her slide along a wall', () => {
    const walker = new Walker({ x: 0, z: 3 }, 0, ground, NORTH);
    for (let step = 0; step < 90; step++) walker.move({ x: 0.7, y: -0.7 }, FRAME);
    expect(walker.spot.x).toBeGreaterThan(1);
  });
});

describe('her poses', () => {
  const puppet = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!);
  const poser = new Poser(puppet);
  const footHeight = (name: 'footRight' | 'footLeft') => {
    puppet.root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(puppet.joints[name], true).min.y;
  };

  it('are 1 unit tall to the top of her comb', () => {
    puppet.root.updateMatrixWorld(true);
    expect(new THREE.Box3().setFromObject(puppet.joints.comb, true).max.y).toBeCloseTo(1);
  });
  it('are all a little different, but repeatable', () => {
    expect(maudePose(5, 1, 1)).toEqual(maudePose(5, 1, 1));
    expect(maudePose(5, 1, 1).turns.body).not.toEqual(maudePose(6, 1, 1).turns.body);
  });
  it('keep a foot near the floor and never sink one through it', () => {
    for (let i = 0; i < 24; i++) {
      poser.show(maudePose(i, (i / 24) * STRIDE, 1));
      const lowest = Math.min(footHeight('footRight'), footHeight('footLeft'));
      expect(lowest).toBeGreaterThan(-0.05);
      expect(lowest).toBeLessThan(0.04);
    }
  });
  it('give both feet the same number of poses, so she never limps', () => {
    const perCycle = (STRIDE / WALK_SPEED) * POSES_PER_SECOND;
    let right = 0;
    for (let i = 0; i < 240; i++) if ((i / perCycle) % 1 < 0.5) right += 1;
    expect(Math.abs(right - 120)).toBeLessThan(8);
  });
  it('rest her legs when she stands', () => {
    expect(effortAt(0)).toBe(0);
    expect(maudePose(9, 0.3, 0).turns.hipRight![0]).toBeCloseTo(0);
  });
});
