import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { settle } from '../../src/core/collide';
import { Hen } from '../../src/puppet/hen';
import { Prop } from '../../src/puppet/prop';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';

const FRAME = 1 / 60;
/** Up the screen is towards the back wall, so x is right and y is away. */
const NORTH = { x: 0, z: -1 };
const STILL = { x: 0, y: 0 };
const RIGHT = { x: 1, y: 0 };
const FLOOR = 0.07;

function game(start: { x: number; z: number; heading: number }, props: Prop[] = []) {
  const ground = coopGround();
  const left = vi.fn();
  const maude = new Hen(start, ground, NORTH, props, [], ({ name }) => left(name));
  const run = (seconds: number, push = STILL, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      maude.update(push, FRAME);
      each();
    }
  };
  const hop = (push = STILL) => maude.update(push, FRAME, false, true);
  const peck = () => maude.update(STILL, FRAME, true);
  return { maude, ground, left, run, hop, peck };
}

const perches = coopGround().perches!;
/** Just left of a thing, looking at it. */
const beside = (name: string, gap = 0.1) => {
  const { x, z, solid } = perches.find((perch) => perch.name === name)!;
  const edge = solid.kind === 'box' ? solid.minX : x - (solid.kind === 'circle' ? solid.radius : solid.halfWidth);
  return { x: edge - BODY_RADIUS - gap, z, heading: Math.PI / 2 };
};

describe('hopping', () => {
  it.each(perches.map(({ name, height }) => [name, height] as const))('takes her onto the %s from the floor, and off it again', (name, height) => {
    const { maude, ground, left, run, hop } = game(beside(name));
    expect(maude.hopInReach(STILL)).toBe(name);
    hop();
    run(0.7);
    expect(maude.state()).toMatchObject({ on: name, airborne: false });
    expect(maude.state().y).toBeCloseTo(FLOOR + height, 1);
    expect(left).not.toHaveBeenCalled();
    // Away from the camera, where none has a neighbour.
    run(0.1, { x: 0, y: 1 });
    hop({ x: 0, y: 1 });
    run(0.7);
    const { on, y, x, z } = maude.state();
    expect(on).toBeNull();
    expect(y).toBeCloseTo(FLOOR, 1);
    expect(left).toHaveBeenCalledExactlyOnceWith(name);
    const free = settle({ x, z }, BODY_RADIUS, ground);
    expect(Math.hypot(free.x - x, free.z - z)).toBeLessThan(1e-6);
  });

  it('only reaches things no higher than she is', () => {
    for (const { height } of perches) expect(height).toBeLessThanOrEqual(1);
  });

  it('is a small hop where there is nothing to land on, and she keeps walking through it', () => {
    const { maude, run, hop } = game(layout.maude);
    run(0.3, { x: 0, y: 1 });
    const from = maude.motion.spot.z;
    hop({ x: 0, y: 1 });
    let highest = 0;
    let slowest = 9;
    run(0.5, { x: 0, y: 1 }, () => {
      highest = Math.max(highest, maude.state().y);
      slowest = Math.min(slowest, maude.state().speed);
    });
    expect(highest).toBeGreaterThan(FLOOR + 0.2);
    expect(slowest).toBeGreaterThan(1.7);
    expect(maude.motion.spot.z).toBeLessThan(from - 0.8);
    expect(maude.state()).toMatchObject({ on: null, airborne: false });
  });

  it('glides: no frame moves her far', () => {
    const { maude, run, hop } = game(beside('crate'));
    hop();
    let last = { ...maude.motion.spot, y: maude.state().y };
    let furthest = 0;
    run(0.8, STILL, () => {
      const now = { ...maude.motion.spot, y: maude.state().y };
      furthest = Math.max(furthest, Math.hypot(now.x - last.x, now.z - last.z));
      last = now;
    });
    expect(furthest).toBeLessThan(0.07);
  });

  it('does not take her onto what is behind her', () => {
    const { maude, run, hop } = game({ ...beside('crate'), heading: -Math.PI / 2 });
    expect(maude.hopInReach(STILL)).toBeNull();
    hop();
    run(0.6);
    expect(maude.state().on).toBeNull();
    // A push that way says which way she means.
    expect(maude.hopInReach(RIGHT)).toBe('crate');
  });

  it('never takes her over a wall, or onto the roosts or Reginald', () => {
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * Math.PI * 2;
      const push = { x: Math.cos(angle), y: Math.sin(angle) };
      const { maude, ground, run } = game(layout.maude);
      for (let step = 0; step < 600; step++) {
        maude.update(push, FRAME, false, step % 20 === 0);
        const { on, airborne, x, z } = maude.state();
        if (on || airborne) continue;
        const free = settle({ x, z }, BODY_RADIUS, ground);
        expect(Math.hypot(free.x - x, free.z - z), `pushing at ${angle}`).toBeLessThan(0.005);
      }
      run(1);
      expect(Math.max(Math.abs(maude.motion.spot.x), Math.abs(maude.motion.spot.z))).toBeLessThanOrEqual(4 - BODY_RADIUS + 1e-6);
    }
  });

  it('goes from one thing straight to the next', () => {
    const { maude, run, hop } = game(beside('crate'));
    hop();
    run(0.7);
    const to = layout.pail.position;
    const { x, z } = maude.motion.spot;
    const way = { x: to[0] - x, y: -(to[2] - z) };
    const length = Math.hypot(way.x, way.y);
    const push = { x: way.x / length, y: way.y / length };
    for (let i = 0; i < 60 && maude.hopInReach(push) !== 'pail'; i++) maude.update(push, FRAME);
    hop(push);
    run(0.7);
    expect(maude.state().on).toBe('pail');
  });

  it('on the run, leaves her a moment on top before she jumps down the far side', () => {
    const { maude, run, hop } = game(beside('pail'));
    hop(RIGHT);
    run(0.6, RIGHT);
    expect(maude.state().on).toBe('pail');
    run(1, { x: -1, y: 0 });
    expect(maude.state().on).toBeNull();
    expect(maude.motion.spot.x).toBeLessThan(layout.pail.position[0] - 0.6);
  });

  it('works with the lantern in her beak, from as close as it lets her come', () => {
    const start = beside('crate', 0.8);
    const group = new THREE.Group();
    group.position.set(start.x + 0.66, 0.6, start.z);
    const lantern = new Prop({ name: 'lantern', group, height: 0.5, radius: 0.17 });
    const { maude, run, hop, peck } = game(start, [lantern]);
    peck();
    run(0.6);
    expect(maude.holding).toBe('lantern');
    run(1, RIGHT);
    expect(maude.hopInReach(RIGHT)).toBe('crate');
    hop(RIGHT);
    run(0.7);
    expect(maude.state()).toMatchObject({ on: 'crate', holding: 'lantern' });
    // Down on the floor, not in the air.
    peck();
    run(0.8);
    expect(maude.holding).toBeNull();
    expect(lantern.gripHeight).toBeCloseTo(FLOOR + 0.5);
  });
});

describe('sitting', () => {
  const up = (name: string) => {
    const all = game(beside(name));
    all.hop();
    all.run(0.6);
    return all;
  };

  it('happens by itself on something round, after a second of keeping still', () => {
    for (const name of ['potato', 'doorknob']) {
      const { maude, run } = up(name);
      expect(maude.state()).toMatchObject({ on: name, sitting: false });
      run(0.6);
      expect(maude.state().sitting).toBe(false);
      const before = maude.puppet.joints.comb.getWorldPosition(new THREE.Vector3()).y;
      run(1.5);
      expect(maude.state().sitting).toBe(true);
      expect(maude.puppet.joints.comb.getWorldPosition(new THREE.Vector3()).y).toBeLessThan(before - 0.12);
    }
  });

  it('turns her far enough round for the player to see her face', () => {
    const { maude, run, hop } = game({ x: layout.nest.position[0], z: 2, heading: Math.PI });
    hop();
    run(3);
    const { on, sitting, heading } = maude.state();
    expect({ on, sitting }).toEqual({ on: 'potato', sitting: true });
    // The camera is on the +z side here.
    expect(Math.cos(heading)).toBeGreaterThan(0.4);
  });

  it('never happens on something flat, or beside something round', () => {
    const { maude, run } = up('crate');
    run(4);
    expect(maude.state()).toMatchObject({ on: 'crate', sitting: false });
    const near = game(beside('potato', 0));
    near.run(4);
    expect(near.maude.state()).toMatchObject({ on: null, sitting: false });
  });

  it('ends at once with a push, and she jumps down that way', () => {
    const { maude, left, run } = up('potato');
    run(3);
    maude.update(RIGHT, FRAME);
    expect(maude.state().sitting).toBe(false);
    run(1, RIGHT);
    expect(maude.state().on).toBeNull();
    expect(left).toHaveBeenCalledExactlyOnceWith('potato');
  });

  it('leaves her where she is after a nudge, and she sits again', () => {
    const { maude, run } = up('doorknob');
    run(2);
    run(0.1, RIGHT);
    run(2);
    expect(maude.state()).toMatchObject({ on: 'doorknob', sitting: true });
  });

  it('ends at once with a peck', () => {
    const { maude, run, peck } = up('potato');
    run(2);
    peck();
    expect(maude.state()).toMatchObject({ on: 'potato', sitting: false, pecking: true });
  });
});
