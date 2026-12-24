import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { settle } from '../../src/core/collide';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { gettingUp } from '../../src/story/gettingUp';

const FRAME = 1 / 60;
const NORTH = { x: 0, z: -1 };
const STILL = { x: 0, y: 0 };
const RIGHT = { x: 1, y: 0 };
const [x, , z] = layout.nest.position;
const until = (id: string) => gettingUp.slice(0, gettingUp.findIndex((beat) => beat.id === id)).reduce((sum, { seconds }) => sum + seconds, 0);

function sit() {
  const maude = new Hen(layout.maude, coopGround(), NORTH);
  const leapt = vi.fn();
  maude.sitOn({ ...layout.seat, spot: { x, z } }, leapt);
  const run = (seconds: number, push = STILL, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      maude.update(push, FRAME);
      each();
    }
  };
  return { maude, leapt, run };
}
const reginald = { spot: { x: layout.reginald.position[0], z: layout.reginald.position[2] }, loud: false };

describe('Maude on her potato', () => {
  it('stays there however long it takes, and nothing is in reach', () => {
    const { maude, run } = sit();
    run(20);
    expect(maude.state()).toMatchObject({ x, z, rising: 'sitting', inReach: null });
    expect(maude.free).toBe(false);
  });

  it('sits lower than she stands, with her feet flat', () => {
    const { maude } = sit();
    const feet = () => {
      maude.puppet.root.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(maude.puppet.joints.footRight, true);
    };
    const comb = () => maude.puppet.joints.comb.getWorldPosition(new THREE.Vector3()).y;
    const sitting = { box: feet(), comb: comb() };
    maude.holdRise(until('leap') - 0.01);
    const standing = { box: feet(), comb: comb() };
    expect(standing.comb - sitting.comb).toBeGreaterThan(0.15);
    // Tucked up under her, not left behind on the straw.
    expect(sitting.box.min.y - 0.07).toBeCloseTo(layout.seat.sitting, 1);
    expect(sitting.box.max.y - sitting.box.min.y).toBeLessThan(0.1);
  });

  it('gets up when told, glides down without a jump, and lands clear of the nest', () => {
    const { maude, leapt, run } = sit();
    maude.getUp();
    let last = maude.motion.spot;
    let furthest = 0;
    run(until('shake') + 0.1, STILL, () => {
      const { spot } = maude.motion;
      furthest = Math.max(furthest, Math.hypot(spot.x - last.x, spot.z - last.z));
      last = spot;
    });
    expect(leapt).toHaveBeenCalledTimes(1);
    expect(furthest).toBeLessThan(0.05);
    expect(maude.free).toBe(true);
    const spot = settle(last, BODY_RADIUS, coopGround());
    expect(Math.hypot(spot.x - last.x, spot.z - last.z)).toBeLessThan(1e-6);
    run(3);
    expect(maude.state().rising).toBeNull();
    expect(maude.motion.spot).toEqual(last);
  });

  it('lets the player walk off the moment she has landed', () => {
    const { maude, run } = sit();
    maude.getUp();
    run(until('shake') + 0.05);
    const from = maude.motion.spot;
    run(0.5, RIGHT);
    expect(maude.state().rising).toBeNull();
    expect(Math.hypot(maude.motion.spot.x - from.x, maude.motion.spot.z - from.z)).toBeGreaterThan(0.5);
  });

  it('skips the long looks for a player who is already pushing', () => {
    const { maude, run } = sit();
    maude.getUp();
    run(0.1);
    run(0.1, RIGHT);
    expect(maude.state().rising).toBe('gather');
  });

  it('gets up early for a player who insists, but not before Reginald has begun, nor for a nudge', () => {
    const { maude, leapt, run } = sit();
    run(3, RIGHT);
    expect(maude.state().rising).toBe('sitting');
    run(0.1);
    maude.watch(reginald);
    run(0.6, RIGHT);
    run(0.2);
    run(0.6, RIGHT);
    expect(maude.state().rising).toBe('sitting');
    run(1, RIGHT);
    expect(maude.state().rising).toBe('gather');
    // His last line comes later, and changes nothing.
    run(3);
    maude.getUp();
    run(5);
    expect(leapt).toHaveBeenCalledTimes(1);
    expect(maude.state().rising).toBeNull();
  });
});
