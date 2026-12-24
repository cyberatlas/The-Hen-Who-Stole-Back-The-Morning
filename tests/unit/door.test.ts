import { Color, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { settle } from '../../src/core/collide';
import { Outlook, type Shot } from '../../src/core/outlook';
import { Trail } from '../../src/core/trail';
import { buildLantern } from '../../src/light/lantern';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { buildDoor } from '../../src/rooms/coop/door';
import { coopGround } from '../../src/rooms/coop/ground';
import { Latch } from '../../src/rooms/coop/latch';
import { layout } from '../../src/rooms/coop/layout';

const FRAME = 1 / 60;
const STILL = { x: 0, y: 0 };
const NORTH = { x: 0, z: -1 };
const [doorX, , doorZ] = layout.door.position;

/** Maude in front of the latch, with the lantern on its peg out of the way or already in her beak. */
function atTheDoor(carrying: boolean) {
  const ground = coopGround();
  const door = buildDoor(layout.door);
  const latch = new Latch(door, layout.door, ground);
  const at = { x: 2.2, z: -2.9 };
  const lantern = buildLantern({ position: carrying ? [at.x, 1.2, at.z + 0.8] : [-2, 1.2, 3], turn: 0 });
  const maude = new Hen({ ...at, heading: carrying ? 0 : Math.PI }, ground, NORTH, [lantern.prop], [latch]);
  const run = (seconds: number, push = STILL) => {
    for (let i = 0; i < seconds * 60; i++) {
      maude.update(push, FRAME);
      latch.update(FRAME, maude.motion.spot);
    }
  };
  const peck = (seconds = 0.6) => {
    maude.update(STILL, FRAME, true);
    run(seconds);
  };
  if (carrying) {
    // Away from the door, so this peck is for the lantern.
    peck();
    expect(maude.holding).toBe('lantern');
  }
  return { ground, door, latch, maude, run, peck };
}

describe('the coop door', () => {
  it('opens for an empty beak', () => {
    const { latch, door, maude, peck, run } = atTheDoor(false);
    expect(maude.atFixture).toBe(true);
    peck();
    expect(latch.opened).toBe(true);
    expect(latch.clear).toBe(false);
    run(2);
    expect(latch.clear).toBe(true);
    // Outwards, away from her.
    expect(door.leaf.rotation.y).toBeGreaterThan(1.7);
    expect(maude.atFixture).toBe(false);
  });

  it('refuses a full beak once, then the same button puts the lantern down, then opens it', () => {
    const { latch, maude, peck, run } = atTheDoor(true);
    run(0.3, { x: 0, y: 1 });
    peck(0.4);
    expect(latch.opened).toBe(false);
    expect(latch.clonking).toBe(true);
    expect(maude.holding).toBe('lantern');
    expect(maude.state().balking).toBe(true);
    run(1.2);
    // She has turned to the player, and away from the door.
    expect(Math.cos(maude.state().heading)).toBeGreaterThan(0.7);
    peck();
    expect(maude.holding).toBeNull();
    expect(latch.opened).toBe(false);
    peck();
    expect(latch.opened).toBe(true);
    expect(maude.holding).toBeNull();
    // With the door open, a peck means the lantern again.
    run(2);
    peck();
    expect(maude.holding).toBe('lantern');
  });

  it('clonks again after she has been away', () => {
    const { latch, maude, peck, run } = atTheDoor(true);
    run(0.3, { x: 0, y: 1 });
    peck(1);
    run(1.4, { x: 0, y: -1 });
    run(1.4, { x: 0, y: 1 });
    peck(0.4);
    expect(maude.holding).toBe('lantern');
    expect(latch.clonking).toBe(true);
  });

  it('lets walking off cut the joke short', () => {
    const { maude, peck, run } = atTheDoor(true);
    run(0.3, { x: 0, y: 1 });
    peck(0.5);
    run(0.3, { x: 0, y: -1 });
    expect(maude.state().balking).toBe(false);
  });

  it('keeps her in until it is open, then lets her out into the yard and back', () => {
    const { ground, maude, peck, run } = atTheDoor(false);
    run(1, { x: 0, y: 1 });
    expect(maude.state().z).toBeGreaterThan(-4);
    peck(3);
    run(1.2, { x: 0, y: 1 });
    const { x, z } = maude.state();
    expect(z).toBeLessThan(doorZ - 0.5);
    expect(Math.abs(x - doorX)).toBeLessThan(layout.door.width / 2 - BODY_RADIUS + 0.01);
    // The walls beside the door are as solid as before.
    expect(settle({ x: 0, z: -4.2 }, BODY_RADIUS, ground).z).toBeCloseTo(-4 + BODY_RADIUS);
    run(3, { x: 0, y: 1 });
    expect(maude.state().z).toBeLessThan(doorZ - 5);
    run(6, { x: 0, y: -1 });
    expect(maude.state().z).toBeGreaterThan(-3);
  });
});

describe('looking out', () => {
  const usual = (): Shot => ({ position: new Vector3(5.7, 5, 3.9), target: new Vector3(1.8, 0.5, -2.3), fov: 30, fog: { near: 10, far: 25, color: new Color(0x0f1630) } });
  const outlook = () => new Outlook({ x: doorX, z: doorZ });
  const outside = new Trail({ x: doorX, z: doorZ });
  const wait = (view: Outlook, maude: { x: number; z: number }, seconds: number, each = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      view.update(maude, FRAME);
      each();
    }
  };

  it('leaves the usual camera alone until the door opens', () => {
    const view = outlook();
    wait(view, { x: 2.2, z: -3.3 }, 3);
    const shot = usual();
    expect(view.blend(shot, outside, 1.4)).toBe(shot);
  });
  it('comes down when the door opens and goes back when she walks away, without a jump', () => {
    const view = outlook();
    view.reveal();
    let last = usual().position;
    let jump = 0;
    const watch = () => {
      const { position } = view.blend(usual(), outside, 1.4);
      jump = Math.max(jump, position.distanceTo(last));
      last = position;
    };
    wait(view, { x: 2.2, z: -3.3 }, 3, watch);
    expect(view.amount).toBe(1);
    expect(last.y).toBeLessThan(1.5);
    wait(view, { x: 2.2, z: -1.5 }, 2, watch);
    expect(view.amount).toBe(0);
    expect(jump).toBeLessThan(0.25);
    // Standing by the open door is not enough to bring it down again. Stepping out is.
    wait(view, { x: 2.2, z: -3.3 }, 2);
    expect(view.amount).toBe(0);
    wait(view, { x: 1.8, z: -4.6 }, 3);
    expect(view.amount).toBe(1);
  });
  it('opens wider on a narrow screen', () => {
    const view = outlook();
    view.reveal();
    wait(view, { x: 2.2, z: -3.3 }, 3);
    expect(view.blend(usual(), outside, 0.46).fov).toBeGreaterThan(view.blend(usual(), outside, 1.44).fov);
  });
});
