import { describe, expect, it } from 'vitest';
import { settle } from '../../src/core/collide';
import { Digging } from '../../src/core/digging';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { dentAt, stubAt } from '../../src/rooms/stubble/camp';
import { ditchPlan } from '../../src/rooms/stubble/ditchLayout';
import { Course } from '../../src/rooms/stubble/ditchLight';
import { isHidden, stubbleGround } from '../../src/rooms/stubble/field';
import { field } from '../../src/rooms/stubble/layout';
import { bankAt, bankSolids, isLoose, lie } from '../../src/rooms/stubble/snow';
import { Trail } from '../../src/rooms/stubble/trail';

const bank = field.buried.find(({ name }) => name === 'bank')!;
const walks = (open: boolean, x: number) => {
  const ground = { ...stubbleGround(), solids: bankSolids(open) };
  let spot = { x, z: bank.z + 2 };
  for (let i = 0; i < 200; i++) spot = settle({ x: spot.x, z: spot.z - 0.02 }, BODY_RADIUS, ground);
  return spot.z < bank.z - 1;
};

describe('the trail under the snow', () => {
  it('has to be uncovered out in the open, where the Owl can see', () => {
    for (const spot of field.buried) expect(isHidden(spot), spot.name).toBe(false);
  });
  it('leads to each covered place, and on from there once it is dug', () => {
    for (const { name, x, z } of field.buried) {
      const ends = field.prints.filter(({ under }) => under !== name).map(({ path }) => path.at(-1)!);
      expect(Math.min(...ends.map(([ex, ez]) => Math.hypot(ex - x, ez - z))), name).toBeLessThan(1.5);
      const next = field.prints.find(({ under }) => under === name)!.path[0];
      expect(Math.hypot(next[0] - x, next[1] - z), name).toBeLessThan(0.5);
    }
  });
  it('brings the next stretch out a print at a time, and loses what she scratches away', () => {
    const trail = new Trail(lie);
    const before = trail.count;
    trail.find('first');
    trail.update(0.2);
    const some = trail.count;
    expect(some).toBeGreaterThan(before);
    trail.update(5);
    expect(trail.count).toBeGreaterThan(some);
    const all = trail.count;
    trail.sweep({ x: 1.2, z: -20 }, 0.6);
    expect(trail.count).toBeLessThan(all);
  });
});

describe('the bank across the field', () => {
  it('can’t be walked through anywhere, until there is a way dug', () => {
    for (let x = -6; x <= 6; x += 0.5) expect(walks(false, x)).toBe(false);
    expect(walks(true, bank.x)).toBe(true);
    expect(walks(true, bank.x + 2)).toBe(false);
    for (let x = -6; x <= 6; x += 0.5) expect(bankAt({ x, z: bank.z })).toBeGreaterThan(0.3);
  });
  it('is dug away down to the flat snow, and no deeper', () => {
    const digging = new Digging(stubbleGround(), isLoose, bankAt);
    digging.add({ ...bank, spot: bank, reach: 1, radius: 1.4, depth: 0.86, kicks: 11, throws: 0, clears: true });
    for (let i = 0; i < 11; i++) digging.scratch(bank, 0);
    for (let i = 0; i < 100; i++) digging.update(1 / 30);
    for (const dx of [-0.4, 0, 0.4]) {
      for (let z = bank.z - 1; z <= bank.z + 1; z += 0.1) {
        const spot = { x: bank.x + dx, z };
        const now = lie(spot) + digging.standing(spot);
        expect(now).toBeGreaterThan(-0.08);
        expect(now).toBeLessThan(0.2);
        expect(digging.pit(spot)).toBeGreaterThan(-0.08);
      }
    }
  });
});

describe('where somebody cold stopped', () => {
  it('has a dent as round as a hen, clear of the lantern and the ice', () => {
    expect(lie(dentAt)).toBeLessThan(-0.2);
    expect(lie(stubAt)).toBeLessThan(-0.13);
    expect(Math.hypot(dentAt.x - stubAt.x, dentAt.z - stubAt.z)).toBeGreaterThan(1);
    expect(new Course(ditchPlan.course).nearest(dentAt).away).toBeGreaterThan(1.6);
  });
});
