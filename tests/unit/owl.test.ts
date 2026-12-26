import { describe, expect, it } from 'vitest';
import { seeded } from '../../src/core/random';
import { isAcross, isHidden, stubbleGround } from '../../src/rooms/stubble/field';
import { field } from '../../src/rooms/stubble/layout';
import { moods, Owl, type Light, type Mood } from '../../src/rooms/stubble/owl';
import { WALK_SPEED, Walker } from '../../src/puppet/walk';

const STEP = 1 / 60;
const still: Light = { spot: { x: 0, z: 0 }, moving: false, hidden: false };
const moving: Light = { ...still, moving: true };

function run(owl: Owl, light: Light | ((time: number) => Light), seconds: number, deep = false): string[] {
  const events: string[] = [];
  for (let time = 0; time < seconds; time += STEP) {
    const event = owl.update(typeof light === 'function' ? light(time) : light, deep, STEP);
    if (event) events.push(event);
  }
  return events;
}

/** Walks the field from bundle to bundle, and stops `reaction` seconds after the warning. Null never stops. */
function cross(mood: Mood, reaction: number | null, seed: number, step = STEP) {
  const owl = new Owl(mood, seeded(seed));
  const walker = new Walker({ x: 0, z: 0 }, Math.PI, stubbleGround(), { x: 0, z: -1 });
  const way = [...field.bundles.map(({ x, z }) => ({ x: x + Math.sign(-x) * 1.1, z })), field.ice];
  let [time, caught, warned, next, longestHold, hold] = [0, 0, 0, 0, 0, 0];
  while (!isAcross(walker.spot) && time < 400) {
    time += step;
    warned = owl.near ? warned + step : 0;
    const stop = reaction !== null && warned > reaction;
    hold = stop ? hold + step : 0;
    longestHold = Math.max(longestHold, hold);
    const [dx, dz] = [way[next].x - walker.spot.x, way[next].z - walker.spot.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.4) next += 1;
    walker.move(stop ? { x: 0, y: 0 } : { x: dx / far, y: -dz / far }, step);
    const event = owl.update({ spot: walker.spot, moving: walker.speed > 0.3, hidden: isHidden(walker.spot) }, walker.spot.z < field.bundles[0].z, step);
    if (event === 'caught') caught += 1;
  }
  return { time, caught, visits: owl.visits, longestHold };
}

describe('the Owl', () => {
  it('never comes for a light that keeps still, nor for one behind a bundle', () => {
    for (const mood of moods) {
      expect(run(new Owl(mood, seeded(3)), still, 120)).toEqual([]);
      expect(run(new Owl(mood, seeded(3)), { ...moving, hidden: true }, 120)).toEqual([]);
    }
  });
  it('comes for a moving light and catches it if it never stops', () => {
    for (const mood of moods) expect(run(new Owl(mood, seeded(3)), moving, 12).slice(0, 2)).toEqual(['sets off', 'caught']);
  });
  it('passes over a light that stops in time, however late that is', () => {
    for (const mood of moods) {
      const owl = new Owl(mood, seeded(3));
      run(owl, moving, mood.summon + 0.2);
      expect(owl.near).toBe(true);
      let stopped = false;
      const events = run(owl, () => ((stopped ||= Math.hypot(owl.at.x, owl.at.z) < 3) ? still : moving), 12);
      expect(events).toEqual(['passes']);
      expect(owl.state).toBe('away');
    }
  });
  it('turns back for a light that moves too soon, but not for one that waits for the all-clear', () => {
    const [soon, patient] = [new Owl(moods[0], seeded(3)), new Owl(moods[0], seeded(3))];
    for (const owl of [soon, patient]) run(owl, moving, moods[0].summon + 0.2);
    let passed = false;
    expect(run(soon, () => ((passed ||= soon.state === 'leaving') ? moving : still), 9)).toContain('caught');
    let clear = false;
    run(patient, () => ((clear ||= !patient.near) ? moving : still), 4);
    expect(patient.state).not.toBe('diving');
    expect(patient.near).toBe(false);
  });
  it('takes a light that hangs from a beak in the open, however still, but not one on the ground', () => {
    const owl = new Owl(moods[0], seeded(3));
    let stopped = false;
    expect(run(owl, () => ({ ...((stopped ||= owl.near) ? still : moving), exposed: true }), 12)).toEqual(['sets off', 'caught']);
    let down = false;
    const other = new Owl(moods[0], seeded(3));
    expect(run(other, () => ((down ||= other.near) ? still : { ...moving, exposed: true }), 12)).toEqual(['sets off', 'passes']);
  });
  it('always leaves in the end, whatever a busy thumb does', () => {
    for (let seed = 1; seed < 60; seed++) {
      const [rand, owl] = [seeded(seed * 97), new Owl(moods[seed % 3], seeded(seed))];
      const spot = { x: 0, z: 0 };
      let [on, way, longest, here] = [false, 0, 0, 0];
      for (let i = 0; i < 60 * 90; i++) {
        if (rand() < 0.03) [on, way] = [rand() < 0.5, rand() * 7];
        if (on) [spot.x, spot.z] = [spot.x + Math.sin(way) * WALK_SPEED * STEP, spot.z + Math.cos(way) * WALK_SPEED * STEP];
        owl.update({ spot: { ...spot }, moving: on, hidden: false }, true, STEP);
        here = owl.state === 'away' ? 0 : here + STEP;
        longest = Math.max(longest, here);
      }
      expect(longest).toBeLessThan(25);
    }
  });
});

describe('crossing the field', () => {
  for (const mood of moods) {
    it(`can be done without a scratch when the Owl is ${mood.name}, and not by just walking`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const careful = cross(mood, 0.8, seed);
        expect(careful.caught).toBe(0);
        expect(careful.visits).toBeGreaterThanOrEqual(2);
        expect(careful.time).toBeLessThan(100);
        expect(careful.longestHold).toBeLessThan(10);
        expect(cross(mood, null, seed).caught).toBeGreaterThan(0);
      }
    });
    it(`is as fair on a slow device when the Owl is ${mood.name}`, () => {
      // Ten pictures a second, the slowest the game goes before time itself slows down.
      for (const step of [1 / 30, 1 / 10]) for (let seed = 1; seed <= 12; seed++) {
        expect(cross(mood, 0.8, seed, step).caught).toBe(0);
        expect(cross(mood, null, seed, step).caught).toBeGreaterThan(0);
      }
    });
  }
});
