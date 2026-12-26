import { describe, expect, it } from 'vitest';
import { Course, DitchLight } from '../../src/rooms/stubble/ditchLight';
import { ditchPlan, tinsPlan } from '../../src/rooms/stubble/ditchLayout';
import { facing, follow } from '../../src/rooms/stubble/tinsBeam';

const { course: points, drifts, plug } = ditchPlan;
const lamp = points[0];

function ditch() {
  const course = new Course(points);
  const light = new DitchLight(course, drifts);
  const wait = (seconds: number, plugs: number[] = [], at: typeof lamp | null = lamp) => {
    for (let left = seconds; left > 1e-6; left -= 1 / 60) light.update(at, plugs, 1 / 60);
  };
  /** Shuffles along a stretch, scratching all the way. */
  const clear = ([from, to]: [number, number]) => {
    for (let along = from; along <= to; along += 0.4) for (let i = 0; i < 60; i++) light.scratch(course.at(along), 1 / 60);
  };
  return { course, light, wait, clear };
}

describe('light in the ice ditch', () => {
  it('stops at the first drift, and runs on when it is scratched away', () => {
    const { light, wait, clear } = ditch();
    wait(3);
    expect(light.to).toBeGreaterThan(1);
    expect(light.to).toBeLessThan(drifts[0][0] + 0.3);
    clear(drifts[0]);
    wait(3);
    expect(light.to).toBeGreaterThan(drifts[0][1]);
    expect(light.to).toBeLessThan(drifts[1][0] + 0.3);
  });

  it('needs every drift cleared and the straw pulled out', () => {
    const { light, wait, clear } = ditch();
    drifts.forEach(clear);
    wait(5, [plug]);
    expect(light.through).toBe(false);
    expect(light.to).toBeCloseTo(plug - 0.2);
    wait(5);
    expect(light.through).toBe(true);
    // Straw put back in the way stops it at once.
    wait(0.1, [plug]);
    expect(light.through).toBe(false);
  });

  it('shines only from a lantern that stands beside clear ice', () => {
    const { course, light, wait } = ditch();
    wait(2, [], null);
    expect(light.glow).toBe(0);
    wait(2, [], { x: lamp.x + 2, z: lamp.z + 2 });
    expect(light.glow).toBe(0);
    wait(2, [], course.at((drifts[0][0] + drifts[0][1]) / 2));
    expect(light.glow).toBe(0);
    wait(2);
    expect(light.glow).toBe(1);
    wait(1, [], null);
    expect(light.glow).toBe(0);
  });

  it('runs both ways from a lantern left halfway', () => {
    const { course, light, wait } = ditch();
    wait(3, [], course.at(3.9));
    expect(light.from).toBeLessThan(3.6);
    expect(light.to).toBeGreaterThan(4.3);
    expect(light.isLit(1)).toBe(false);
  });

  it('gives way after a moment of scratching, and not to scratching beside it', () => {
    const { course, light } = ditch();
    const middle = (drifts[0][0] + drifts[0][1]) / 2;
    expect(light.scratch(course.beside(middle, 2), 1)).toBe(false);
    let seconds = 0;
    while (light.snow[Math.floor(middle / 0.1) * 5 + 2] > 0 && seconds < 5) {
      light.scratch(course.at(middle), 1 / 60);
      seconds += 1 / 60;
    }
    expect(seconds).toBeGreaterThan(0.25);
    expect(seconds).toBeLessThan(0.8);
  });
});

describe('light in the pie tins', () => {
  const { from, tins, perch } = tinsPlan;
  const goals = [...tins, perch];
  const right = tins.map((tin, i) => facing(i ? tins[i - 1] : from, tin, goals[i + 1]));
  const quarter = Math.PI / 4;
  const run = (off: number[]) => follow(from, tins, right.map((turn, i) => turn - off[i] * quarter), perch);

  it('gets from the ice to the perch when every tin faces the right way', () => {
    expect(run([0, 0, 0]).map(({ hits }) => hits)).toEqual([0, 1, 2, 'perch']);
  });

  it('has exactly one answer, and does not start with it', () => {
    let answers = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
      if (run([a, b, c]).at(-1)!.hits === 'perch') answers += 1;
    }
    expect(answers).toBe(1);
    expect(run(tins.map(({ off }) => off))).toHaveLength(2);
  });

  it('lets the tins be solved one after another', () => {
    expect(run([0, 1, 3]).map(({ hits }) => hits)).toEqual([0, 1, null]);
    expect(run([0, 0, 3]).map(({ hits }) => hits)).toEqual([0, 1, 2, null]);
  });

  it('comes to an end even when two tins face each other', () => {
    for (let a = 0; a < 64; a++) for (let b = 0; b < 64; b++) {
      const beams = follow(from, tins, [(a / 64) * Math.PI, (b / 64) * Math.PI, 0.3], perch);
      expect(beams.length).toBeLessThanOrEqual(tins.length + 2);
    }
  });
});
