import { describe, expect, it } from 'vitest';
import { Warmth, type Air } from '../../src/light/warmth';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { buildLantern } from '../../src/light/lantern';
import { openYard } from '../../src/rooms/yard/ground';
import { errand, farm } from '../../src/rooms/yard/layout';
import { YardStory } from '../../src/rooms/yard/yardStory';

const open: Air = { heated: false, lantern: false, sheltered: false };
const after = (warmth: Warmth, air: Partial<Air>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) warmth.update({ ...open, ...air }, 1 / 60);
  return warmth.value;
};

describe('how warm Maude is', () => {
  it('takes her most of a minute to freeze in the open, and a few seconds to thaw', () => {
    const warmth = new Warmth();
    expect(after(warmth, {}, 30)).toBeGreaterThan(0.2);
    expect(warmth.frozen).toBe(false);
    after(warmth, {}, 25);
    expect(warmth.frozen).toBe(true);
    expect(after(warmth, { heated: true }, 4)).toBe(1);
  });
  it('never freezes beside her lantern, and never shows it either', () => {
    const warmth = new Warmth();
    after(warmth, { lantern: true }, 300);
    expect(warmth.chill).toBe(0);
    const cold = new Warmth();
    after(cold, {}, 40);
    expect(cold.chill).toBeGreaterThan(0.5);
    after(cold, { lantern: true }, 15);
    expect(cold.chill).toBeCloseTo(0);
  });
  it('gets no colder on a dark porch', () => {
    const warmth = new Warmth();
    const before = after(warmth, {}, 20);
    expect(after(warmth, { sheltered: true }, 60)).toBe(before);
  });
});

describe('the warm places', () => {
  const door = { x: layout.door.position[0], z: layout.door.position[2] };
  const visit = () => {
    const ground = coopGround();
    const yard = new YardStory(door, ground);
    openYard(ground, layout.door);
    const lantern = buildLantern({ position: [0, 0.5, 0], turn: 0 }).prop;
    const at = (x: number, z: number) => {
      yard.update({ maude: { x: door.x + x, z: door.z + z }, holding: null, lantern }, 1 / 60);
      return yard.air;
    };
    return { yard, at };
  };
  it('are the coop and the waterer, and she wakes up at the last one', () => {
    const { yard, at } = visit();
    expect(at(0, 1.5).heated).toBe(true);
    expect(yard.lastWarm.spot.z).toBeCloseTo(door.z + 1.3);
    expect(at(0, -6).heated).toBe(false);
    expect(yard.lastWarm.spot.z).toBeCloseTo(door.z + 1.3);
    const [x, z] = errand.waterer.at;
    expect(at(x + 1, z).heated).toBe(true);
    at(3, -8);
    expect(yard.lastWarm.spot.x).toBeCloseTo(door.x + x + 1);
  });
  it('do not include a cold truck or a dark porch', () => {
    const { at } = visit();
    const { truck, house } = farm;
    expect(at(truck.at[0], truck.at[1] + 1.8).heated).toBe(false);
    const porch = at(house.at[0], house.at[1] + 0.9);
    expect(porch.heated).toBe(false);
    expect(porch.sheltered).toBe(true);
  });
});
