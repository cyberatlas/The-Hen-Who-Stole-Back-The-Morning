import { describe, expect, it } from 'vitest';
import { Beak, type Fixture, type Thing } from '../../src/core/beak';
import { nearestOn, Trifle } from '../../src/core/trifle';
import { noises } from '../../src/foley/noises';
import { coopGround } from '../../src/rooms/coop/ground';
import { coopTrifles, yardTrifles } from '../../src/rooms/trifles';
import { Oddments } from '../../src/rooms/yard/oddments';

describe('things to peck at for fun', () => {
  const lantern = { name: 'lantern', spot: { x: 0, z: 0.5 }, gripHeight: 1, radius: 0.1 } satisfies Thing;
  const crate = () => new Trifle({ name: 'crate', gripHeight: 0.3, solid: { kind: 'box', minX: 0.4, maxX: 1.4, minZ: -1, maxZ: 1 } }, () => {});
  const latch: Fixture = { spot: { x: 0.9, z: 0 }, gripHeight: 1, reach: 1.15, answers: () => true, peck: () => false };
  const here = { x: 0, z: 0 };

  it('never win over something that matters, or over something to carry', () => {
    const toy = crate();
    toy.update(here);
    const ground = { bounds: { minX: -9, maxX: 9, minZ: -9, maxZ: 9 }, solids: [] };
    expect(new Beak([], [toy]).choose(here, 0, ground)).toMatchObject({ kind: 'use', fixture: toy });
    expect(new Beak([], [toy, latch]).choose(here, 0, ground)).toMatchObject({ kind: 'use', fixture: latch });
    expect(new Beak([lantern], [toy]).choose(here, 0, ground)).toMatchObject({ kind: 'pickUp' });
    // With a full beak she puts down what she has.
    const full = new Beak([], [toy]);
    full.holding = lantern;
    expect(full.choose(here, 0, ground).kind).toBe('putDown');
    // The Peck button only stirs for what matters.
    expect(new Beak([], [toy]).fixtureInReach(here)).toBeNull();
  });

  it('answer at the edge that is closest to her, and not from underneath her', () => {
    const toy = crate();
    toy.update({ x: 0.1, z: 0.7 });
    expect(toy.spot).toEqual({ x: 0.4, z: 0.7 });
    toy.update({ x: 1, z: 0 });
    expect(toy.answers(null)).toBe(false);
    const turned = nearestOn({ kind: 'turned', x: 0, z: 0, halfWidth: 2, halfDepth: 0.5, turn: Math.PI / 2 }, { x: 3, z: 1 });
    expect(turned.x).toBeCloseTo(0.5);
    expect(turned.z).toBeCloseTo(1);
  });

  it('each have a noise of their own kind, in the coop and in the yard', () => {
    const ground = coopGround();
    const doorway = { x: 1.8, z: -4 };
    const all = [...coopTrifles(ground), ...yardTrifles(doorway, new Oddments(doorway, ground).solids)];
    for (const { noise: name } of all) expect(Object.keys(noises)).toContain(name);
    // Whatever she can hop onto also answers a peck.
    for (const { name } of ground.perches!) expect(all.map((one) => one.name)).toContain(name);
  });
});
