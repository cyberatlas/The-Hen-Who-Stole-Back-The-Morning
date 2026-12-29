import { describe, expect, it } from 'vitest';
import type { Ground } from '../../src/core/collide';
import { HOLD, PeckPress } from '../../src/core/hold';
import { FLOOR_HEIGHT, Hen, type Kicked } from '../../src/puppet/hen';
import { mayStop, scratchFrame, sweeps } from '../../src/puppet/scratch';
import * as THREE from 'three/webgpu';
import { Prop } from '../../src/puppet/prop';

const FRAME = 1 / 60;
const STILL = { x: 0, y: 0 };

function press(held: number, putsDown: boolean) {
  const button = new PeckPress();
  const pecks: number[] = [];
  let holds = 0;
  for (let i = 0; i < 90; i++) {
    const { peck, hold } = button.update(i === 0, i < held, FRAME, () => putsDown);
    if (peck) pecks.push(i);
    if (hold) holds += 1;
  }
  return { pecks, holds };
}

describe('the Peck button', () => {
  it('pecks at once with an empty beak, however long it is held', () => {
    expect(press(0, false)).toEqual({ pecks: [0], holds: 0 });
    expect(press(6, false)).toEqual({ pecks: [0], holds: 0 });
    const long = press(60, false);
    expect(long.pecks).toEqual([0]);
    expect(long.holds).toBeGreaterThan(20);
  });
  it('waits for the button to come up before it puts something down', () => {
    expect(press(0, true)).toEqual({ pecks: [0], holds: 0 });
    expect(press(12, true)).toEqual({ pecks: [12], holds: 0 });
    // Held, she scratches, and keeps what she has.
    expect(press(60, true).pecks).toEqual([]);
  });
});

function play(carrying = false) {
  const ground: Ground = { bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, solids: [] };
  const group = new THREE.Group();
  group.position.set(0, 0.6, 0.6);
  const jar = new Prop({ name: 'jar', group, height: 0.3, radius: 0.1 });
  const hen = new Hen({ x: 0, z: 0, heading: 0 }, ground, { x: 0, z: -1 }, carrying ? [jar] : []);
  const kicks: Kicked[] = [];
  const run = (seconds: number, { held = false, push = STILL, pressed = false } = {}) => {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      hen.update(push, FRAME, pressed && i === 0, false, held);
      const kick = hen.takeKick();
      if (kick) kicks.push(kick);
    }
  };
  if (carrying) {
    run(1, { pressed: true });
    expect(hen.holding).toBe('jar');
  }
  return { hen, run, kicks };
}

describe('scratching', () => {
  it('goes on for as long as the button is held, and says where', () => {
    const { hen, run, kicks } = play();
    run(HOLD - 0.1, { pressed: true, held: true });
    expect(hen.scratching).toBeNull();
    run(3, { held: true });
    expect(hen.scratching!.z).toBeGreaterThan(0);
    expect(kicks.length).toBeGreaterThanOrEqual(5);
    expect(new Set(kicks.map(({ foot }) => foot)).size).toBe(2);
    run(0.6);
    expect(hen.scratching).toBeNull();
    expect(hen.motion.spot).toEqual({ x: 0, z: 0 });
  });
  it('works with a full beak, and a tap still puts things down', () => {
    const { hen, run, kicks } = play(true);
    run(2, { pressed: true, held: true });
    run(0.6);
    expect(kicks.length).toBeGreaterThan(2);
    expect(hen.holding).toBe('jar');
    run(0.1, { pressed: true, held: true });
    expect(hen.holding).toBe('jar');
    run(0.6);
    expect(hen.holding).toBeNull();
  });
  it('stops as she walks on, and begins again when she stands', () => {
    const { hen, run, kicks } = play();
    run(1.5, { pressed: true, held: true });
    run(1, { held: true, push: { x: 0, y: 1 } });
    expect(hen.scratching).toBeNull();
    expect(hen.motion.spot.z).toBeLessThan(-0.5);
    const before = kicks.length;
    run(1, { held: true });
    expect(kicks.length).toBeGreaterThan(before);
  });
  it('shuffles up to a place that is meant to be dug', () => {
    const { hen, run } = play();
    hen.digsAt = () => ({ x: 0.7, z: 0 });
    run(2, { pressed: true, held: true });
    expect(hen.motion.spot.x).toBeCloseTo(0.6, 1);
    expect(hen.motion.heading).toBeCloseTo(Math.PI / 2, 1);
  });
  it('keeps the other foot on the ground', () => {
    const hen = play().hen;
    for (let step = 0; step < 17; step++) {
      const { right, left } = scratchFrame(step, false);
      expect(right && left).toBeNull();
      if (sweeps(step)) expect(mayStop(step)).toBe(false);
    }
    expect(hen.state().y).toBe(FLOOR_HEIGHT);
  });
});
