import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { AHEAD, Beak, placeToPutDown, REACH, type Fixture, type Thing } from '../../src/core/beak';
import { settle } from '../../src/core/collide';
import { Swing } from '../../src/core/swing';
import { buildLantern, LANTERN_HEIGHT } from '../../src/light/lantern';
import { Hen } from '../../src/puppet/hen';
import { WALK_SPEED } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';

const FRAME = 1 / 60;
const NORTH = { x: 0, z: -1 };
const STILL = { x: 0, y: 0 };
const open = () => ({ bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, solids: [] });
const thing = (name: string, x: number, z: number): Thing => ({ name, spot: { x, z }, gripHeight: 0.5, radius: 0.15 });
const fixture = (answers: Fixture['answers'], keeps = false): Fixture => ({ spot: { x: 0, z: 0.8 }, gripHeight: 0.5, reach: 1, answers, peck: () => keeps });

describe('one beak', () => {
  const here = { x: 0, z: 0 };

  it('picks up the nearest thing in reach, and only one', () => {
    const [near, far] = [thing('near', 0.5, 0), thing('far', 0, REACH - 0.1)];
    const beak = new Beak([far, near]);
    beak.finish(beak.choose(here, 0, open()));
    expect(beak.holding).toBe(near);
    expect(beak.inReach(here)).toBeNull();
    expect(beak.choose(here, 0, open()).kind).toBe('putDown');
  });
  it('pecks at nothing when nothing is near', () => {
    expect(new Beak([thing('far', 0, REACH + 0.1)]).choose(here, 0, open()).kind).toBe('nothing');
  });
  it('uses what she holds when something answers to it, and otherwise puts it down', () => {
    const lantern = thing('lantern', 0.5, 0);
    const beak = new Beak([lantern], [fixture((holding) => holding?.name === 'lantern', true)]);
    expect(beak.choose(here, 0, open()).kind).toBe('pickUp');
    beak.holding = lantern;
    const peck = beak.choose(here, 0, open());
    expect(peck.kind).toBe('use');
    beak.finish(peck);
    expect(beak.holding).toBeNull();
    beak.holding = thing('key', 0, 0);
    expect(beak.choose(here, 0, open()).kind).toBe('putDown');
  });
  it('leaves what she put down where it is until the thing she put it down for has had enough', () => {
    const lantern = thing('lantern', 0.4, 0);
    let stuck = true;
    const egg = { ...fixture((holding) => holding === null), wantsMore: () => stuck };
    const beak = new Beak([lantern], [egg]);
    beak.holding = lantern;
    beak.finish(beak.choose(here, 0, open()));
    for (let i = 0; i < 2; i++) {
      const peck = beak.choose(here, 0, open());
      expect(peck.kind).toBe('use');
      beak.finish(peck);
    }
    stuck = false;
    beak.finish(beak.choose(here, 0, open()));
    expect(beak.choose(here, 0, open())).toMatchObject({ kind: 'pickUp', thing: lantern });
  });
  it('hints only at what the peck will really do', () => {
    const lantern = thing('lantern', 0.9, 0);
    const beak = new Beak([lantern], [fixture((holding) => holding === null)]);
    // The latch is nearer, but a peck at the lantern must not open the door by mistake.
    expect(beak.wouldTake(here)).toBe(lantern);
    expect(beak.choose(here, 0, open()).kind).toBe('pickUp');
    // Once put down for the latch's sake, the lantern waits.
    beak.finish({ kind: 'putDown', thing: lantern, spot: lantern.spot });
    expect(beak.wouldTake(here)).toBeNull();
    expect(beak.choose(here, 0, open()).kind).toBe('use');
  });
  it('lets something answer only to an empty beak', () => {
    const beak = new Beak([], [fixture((holding) => holding === null)]);
    expect(beak.choose(here, 0, open()).kind).toBe('use');
    beak.holding = thing('lantern', 0, 0);
    expect(beak.choose(here, 0, open()).kind).toBe('putDown');
  });
  it('always finds free floor in the coop, wherever she stands and faces', () => {
    const ground = coopGround();
    for (let i = 0; i < 1500; i++) {
      const from = { x: ((i * 0.37) % 7.2) - 3.6, z: ((i * 0.83) % 7.2) - 3.6 };
      const stands = settle(from, 0.36, ground);
      // Only places she can really stand, not inside the furniture.
      if (Math.hypot(stands.x - from.x, stands.z - from.z) > 1e-6) continue;
      const spot = placeToPutDown(from, i * 0.7, 0.15, ground);
      expect(spot, `from ${from.x}, ${from.z}`).not.toBeNull();
      const free = settle(spot!, 0.15, ground);
      expect(Math.hypot(free.x - spot!.x, free.z - spot!.z)).toBeLessThan(1e-6);
    }
  });
});

describe('swinging', () => {
  it('lags behind a start, and comes to rest', () => {
    const swing = new Swing();
    swing.jolt(WALK_SPEED, 0);
    for (let i = 0; i < 6; i++) swing.update(FRAME);
    expect(swing.x).toBeLessThan(-0.05);
    for (let i = 0; i < 300; i++) swing.update(FRAME);
    expect(Math.abs(swing.x)).toBeLessThan(0.01);
  });
  it('looks the same at any frame rate', () => {
    const after = (rate: number) => {
      const swing = new Swing();
      swing.jolt(1, 0);
      for (let i = 0; i < rate / 2; i++) swing.update(1 / rate);
      return swing.x;
    };
    expect(after(30)).toBeCloseTo(after(120), 3);
  });
});

describe('Maude and the lantern', () => {
  function meet(ground = open(), heading = 0) {
    const lantern = buildLantern({ position: [0, 1.22, 0.9], turn: 0 });
    const maude = new Hen({ x: 0, z: 0, heading }, ground, NORTH, [lantern.prop]);
    const run = (seconds: number, push = STILL, each = () => {}) => {
      for (let i = 0; i < seconds * 60; i++) {
        maude.update(push, FRAME);
        each();
      }
    };
    const peck = (each?: () => void) => {
      maude.update(STILL, FRAME, true);
      run(1, STILL, each);
    };
    return { lantern, maude, run, peck };
  }

  it('takes it from the peg within a quarter of a second, and the light never jumps', () => {
    const { lantern, maude, run } = meet();
    let last = lantern.glow.position.clone();
    let jump = 0;
    const watch = () => {
      jump = Math.max(jump, last.distanceTo(lantern.glow.position));
      last = lantern.glow.position.clone();
    };
    maude.update(STILL, FRAME, true);
    run(0.25, STILL, watch);
    expect(maude.holding).toBe('lantern');
    run(1, STILL, watch);
    expect(jump).toBeLessThan(0.1);
    // A sharp turn swings it round fast, but still smoothly.
    run(1, { x: 1, y: 0 }, watch);
    run(1, { x: -1, y: 0 }, watch);
    expect(jump).toBeLessThan(0.18);
  });
  it('hangs it from her beak and carries the light along', () => {
    const { lantern, maude, run, peck } = meet();
    peck();
    run(2, { x: 1, y: 0 });
    const tip = maude.puppet.joints.beakTip.getWorldPosition(new THREE.Vector3());
    expect(lantern.group.position.distanceTo(tip)).toBeLessThan(0.08);
    expect(lantern.glow.position.x).toBeGreaterThan(3);
    // Clear of the floor.
    expect(lantern.group.position.y - LANTERN_HEIGHT).toBeGreaterThan(0.09);
  });
  it('leaves it shining on the floor, in her way, until she takes it back', () => {
    const ground = open();
    const { lantern, maude, run, peck } = meet(ground);
    peck();
    peck();
    expect(maude.holding).toBeNull();
    expect(lantern.group.position.y).toBeCloseTo(0.07 + LANTERN_HEIGHT);
    expect(lantern.group.rotation.x).toBeCloseTo(0);
    expect(lantern.flame.light.intensity).toBeGreaterThan(0);
    expect(ground.solids).toHaveLength(1);
    const { x, z } = lantern.group.position;
    expect(Math.hypot(x - maude.state().x, z - maude.state().z)).toBeCloseTo(AHEAD, 1);
    run(1, { x: 0, y: -1 });
    expect(Math.hypot(x - maude.state().x, z - maude.state().z)).toBeGreaterThan(0.5);
    run(0.2, { x: 0, y: 1 });
    peck();
    expect(maude.holding).toBe('lantern');
    expect(ground.solids).toHaveLength(0);
  });
  it('turns round for something behind her', () => {
    const { maude, peck } = meet(open(), Math.PI);
    peck();
    expect(maude.holding).toBe('lantern');
    expect(Math.cos(maude.state().heading)).toBeGreaterThan(0.95);
  });
  it('never pushes it through a wall, however she turns', () => {
    const ground = { bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 }, solids: [] };
    const { lantern, run, peck } = meet(ground);
    peck();
    let furthest = 0;
    for (let i = 0; i < 24; i++) {
      run(0.6, { x: Math.sin(i * 2.4), y: Math.cos(i * 2.4) }, () => {
        const { x, z } = lantern.group.position;
        furthest = Math.max(furthest, Math.abs(x), Math.abs(z));
      });
    }
    expect(furthest).toBeLessThan(2.12);
  });
});
