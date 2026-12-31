import { describe, expect, it, vi } from 'vitest';
import { settle, type Air, type Ground, type Spot } from '../../src/core/collide';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { heightAt, landAt, lands, perches, SNOW } from '../../src/rooms/creek/layout';
import { Slide, towardsLight } from '../../src/rooms/creek/slide';

const FRAME = 1 / 60;
const AHEAD = Math.PI;
const STILL = { x: 0, y: 0 };

function slid(from: Spot, heading: number) {
  const slide = new Slide(from, heading);
  for (let i = 0; i < 600 && !slide.over; i++) slide.update(FRAME);
  return slide;
}

describe('a lantern on the ice', () => {
  it.each([-0.9, -0.3, 0.3, 0.9, 1.5])('goes straight over to the first island from x %s', (x) => {
    const { spot, bounces } = slid({ x, z: -2.6 }, AHEAD);
    expect(landAt(spot, 0.2)?.name).toBe('lodge');
    expect(bounces).toBe(0);
  });

  it.each([-0.7, -0.6, -0.5, -0.4])('sent straight on from the lodge at x %s, comes off the boat to the duck house', (x) => {
    const { spot, bounces } = slid({ x, z: -9.4 }, AHEAD);
    expect(bounces).toBe(1);
    expect(landAt(spot, 0.25)?.name).toBe('duck house');
  });

  it('is stopped by the reeds on the short way there', () => {
    const { spot, bounces } = slid({ x: -0.6, z: -9.4 }, Math.atan2(-1.6, -3.4));
    expect(bounces).toBe(0);
    expect(landAt(spot, 0.25)).toBeNull();
    // It still shows her the way, for a player who tries it.
    expect(towardsLight({ x: 0.3, z: -8.5 }, AHEAD, spot)).not.toBeNull();
  });

  it.each([-4, -3, -2, -1.5])('reaches the far bank from x %s', (x) => {
    expect(landAt(slid({ x, z: -16.4 }, AHEAD).spot, 0.2)?.name).toBe('far bank');
  });
});

function onPerch(name: string, leaves: Air['leaves']) {
  const perch = perches.find((one) => one.name === name)!;
  const land = landAt(perch, 0.4)!;
  const lit = vi.fn();
  const ground: Ground = {
    bounds: { ...land.edges }, solids: perches.map(({ solid }) => solid), height: heightAt, perches,
    air: { leaves, lands: (spot) => { lit(spot); ground.bounds = { ...(landAt(spot, 0.12)?.edges ?? { minX: -99, maxX: 99, minZ: -99, maxZ: 99 }) }; } },
  };
  const maude = new Hen({ ...land.safe, heading: AHEAD }, ground, { x: 0, z: -1 });
  const run = (seconds: number, holds = false, push = STILL) => {
    for (let i = 0; i < seconds * 60; i++) maude.update(push, FRAME, false, false, false, holds);
  };
  const climb = land.name === 'bank' ? ['willow knee', 'willow bough', 'willow fork'] : land.name === 'lodge' ? ['lodge sticks', 'lodge top'] : ['duck house step', 'duck house roof'];
  for (const step of climb) {
    const { x, z } = perches.find((one) => one.name === step)!;
    // From the floor, walk round to its near side.
    if (step === climb[0]) maude.stand(settle({ x: x + 0.2, z: z + 0.85 }, BODY_RADIUS, ground), AHEAD);
    const { spot } = maude.motion;
    const far = Math.hypot(x - spot.x, z - spot.z);
    const push = { x: (x - spot.x) / far, y: -(z - spot.z) / far };
    maude.update(push, FRAME, false, true);
    run(0.8);
    expect(maude.state().on).toBe(step);
  }
  const flies = (holds: boolean, push = STILL) => {
    maude.update(push, FRAME, false, true, false, holds);
    run(4, holds, push);
    return maude.motion.spot;
  };
  return { maude, flies, landed: lit };
}

describe('fluttering', () => {
  const names = lands.map(({ name }) => name);
  const there = [['willow fork', { x: 0.25, z: -6.1 }, names[1]], ['lodge top', { x: -2.4, z: -12.8 }, names[2]], ['duck house roof', { x: -2.4, z: -20.9 }, names[3]]] as const;

  it.each(there)('carries her from the %s to the next snow', (name, light, land) => {
    const { flies, maude } = onPerch(name, (from, way, pushed) => ({ how: 'flutters', way: towardsLight(from, way, light, pushed)! }));
    const spot = flies(true);
    expect(landAt(spot)?.name).toBe(land);
    expect(maude.state()).toMatchObject({ airborne: false, on: null });
    expect(maude.state().y).toBeCloseTo(SNOW, 5);
  });

  it.each(there)('falls short of it from the %s if the button is let go', (name, light) => {
    const { flies } = onPerch(name, (from, way, pushed) => ({ how: 'flutters', way: towardsLight(from, way, light, pushed)! }));
    expect(landAt(flies(false), 0.12)).toBeNull();
  });

  it('takes her no further than the foot of the willow with her beak full, and keeps her up there in the dark', () => {
    const heavy = onPerch('willow fork', (_, way) => ({ how: 'drops', way }));
    const fell = heavy.flies(true);
    expect(fell.z).toBeGreaterThan(-4);
    const scared = onPerch('willow fork', (_, way) => ({ how: 'stays', way }));
    scared.flies(true);
    expect(scared.maude.state().on).toBe('willow fork');
    expect(scared.landed).not.toHaveBeenCalled();
  });

  it('cannot hop straight up to the high places', () => {
    const { x, z } = perches.find(({ name }) => name === 'lodge top')!;
    const ground: Ground = { bounds: lands[1].edges, solids: perches.map(({ solid }) => solid), height: heightAt, perches };
    const maude = new Hen({ x: x + 1, z, heading: -Math.PI / 2 }, ground, { x: 0, z: -1 });
    expect(maude.hopInReach({ x: -1, y: 0 })).not.toBe('lodge top');
  });

  it('wants a light ahead', () => {
    expect(towardsLight({ x: 0, z: 0 }, AHEAD, null)).toBeNull();
    expect(towardsLight({ x: 0, z: 0 }, AHEAD, { x: 0, z: 4 })).toBeNull();
    expect(towardsLight({ x: 0, z: 0 }, AHEAD, { x: 0, z: -4 })).not.toBeNull();
  });
});
