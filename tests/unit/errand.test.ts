import { describe, expect, it } from 'vitest';
import { placedAt, settle, type Ground, type Spot } from '../../src/core/collide';
import { buildLantern } from '../../src/light/lantern';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { openYard } from '../../src/rooms/yard/ground';
import { errand, farm } from '../../src/rooms/yard/layout';
import { YardStory } from '../../src/rooms/yard/yardStory';

const FRAME = 1 / 60;
const door = { x: layout.door.position[0], z: layout.door.position[2] };
/** Measured from the doorway, like the yard's own data. */
const out = (x: number, z: number): Spot => ({ x: door.x + x, z: door.z + z });

/** Maude in the yard, with the lantern in her beak. */
function visit() {
  const ground = coopGround();
  const yard = new YardStory(door, ground);
  openYard(ground, layout.door);
  const from = out(0, -8);
  const lantern = buildLantern({ position: [from.x, 0.5, from.z + 0.7], turn: 0 });
  const maude = new Hen({ ...from, heading: 0 }, ground, { x: 0, z: -1 }, [lantern.prop, ...yard.props], yard.fixtures);
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      maude.update({ x: 0, y: 0 }, FRAME);
      yard.update({ maude: maude.motion.spot, holding: maude.holding, lantern: lantern.prop }, FRAME);
    }
  };
  const peck = () => {
    maude.update({ x: 0, y: 0 }, FRAME, true);
    run(1);
  };
  const go = (spot: Spot, heading = 0) => {
    maude.stand(spot, heading);
    run(0.5);
  };
  peck();
  expect(maude.holding).toBe('lantern');
  return { ground, yard, lantern, maude, run, peck, go };
}

const pile = { x: farm.woodpile.at[0], z: farm.woodpile.at[1] };
/** Beside the jar, on the side away from the logs. */
const byTheJar = (() => {
  const { x, z } = placedAt({ x: -2.6, z: -1.5 }, pile, farm.woodpile.turn);
  return out(x, z);
})();
const free = (spot: Spot, ground: Ground) => {
  const at = settle(spot, BODY_RADIUS, ground);
  return Math.hypot(at.x - spot.x, at.z - spot.z) < 1e-6;
};

describe('the oil jar behind the woodpile', () => {
  it('cannot be found in the dark, only once the lantern is left beside it', () => {
    const { yard, maude, peck, go, ground } = visit();
    expect(free(byTheJar, ground)).toBe(true);
    // The lantern stays by the door, and she looks for the jar without it.
    peck();
    expect(maude.holding).toBeNull();
    go(byTheJar, 1.2);
    expect(yard.jar.seen).toBe(0);
    expect(maude.inReach).toBeNull();
    peck();
    expect(maude.holding).toBeNull();
    // With it.
    go(out(0, -8));
    peck();
    expect(maude.holding).toBe('lantern');
    go(byTheJar, 1.2);
    expect(yard.jar.seen).toBeCloseTo(1);
    peck();
    expect(maude.holding).toBeNull();
    peck();
    expect(maude.holding).toBe('oil jar');
    // From now on she knows where she has put it, light or no light.
    go(out(1, -6), Math.PI);
    peck();
    expect(maude.holding).toBeNull();
    expect(maude.inReach).toBe('oil jar');
  });
});

const onHouse = (x: number, z: number) => {
  const spot = placedAt({ x, z }, { x: farm.house.at[0], z: farm.house.at[1] }, farm.house.turn);
  return out(spot.x, spot.z);
};
/** In the snow beside the truck's hood. */
const byTheHood = (() => {
  const { x, z } = placedAt({ x: -3, z: 1.6 }, { x: farm.truck.at[0], z: farm.truck.at[1] }, farm.truck.turn);
  return out(x, z);
})();

/** Whether she can get from the yard onto the porch. */
function porchIsOpen(ground: Ground): boolean {
  const STEP = 0.1;
  const from = onHouse(0, 3.4);
  const seen = new Set<string>();
  const next: [number, number][] = [[0, 0]];
  while (next.length) {
    const [i, j] = next.pop()!;
    const spot = { x: from.x + i * STEP, z: from.z + j * STEP };
    if (seen.has(`${i},${j}`) || !free(spot, ground) || Math.hypot(i, j) > 60) continue;
    seen.add(`${i},${j}`);
    if (Math.hypot(spot.x - onHouse(0, 0.7).x, spot.z - onHouse(0, 0.7).z) < 0.2) return true;
    next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return false;
}

describe('Soot and the truck', () => {
  it('blocks the porch until the lantern has been left by the hood, which then stays warm', () => {
    const { ground, yard, maude, run, peck, go } = visit();
    expect(porchIsOpen(ground)).toBe(false);
    go(onHouse(0.3, 2.9), Math.PI);
    expect(yard.soot.words?.lines[0]).toBe('These are my steps.');
    run(8);
    expect(yard.soot.words).toBeNull();

    // Carrying it past is not enough.
    go(byTheHood, 2);
    run(6);
    expect(yard.hood.warmth).toBe(0);
    peck();
    expect(maude.holding).toBeNull();
    run(4);
    expect(yard.hood.warm).toBe(true);
    // He is gone from the steps, and she may have her lantern back.
    peck();
    expect(maude.holding).toBe('lantern');
    go(out(0, -6));
    run(12);
    expect(yard.soot.state).toBe('hood');
    expect(yard.hood.warm).toBe(true);
    expect(porchIsOpen(ground)).toBe(true);
  });
  it('answers a peck, and lets her put the lantern down beside him after that', () => {
    const { yard, maude, run, peck, go } = visit();
    go(onHouse(0.2, 2.4), Math.PI);
    run(8);
    peck();
    expect(maude.holding).toBe('lantern');
    expect(yard.soot.words?.lines[0]).toBe('Warm thing, that lantern.');
    peck();
    expect(maude.holding).toBeNull();
    run(4);
    // First the talk she freed her beak for, then the lantern again.
    peck();
    expect(yard.soot.words?.lines[0]).toBe('I’d move for a warm hood.');
    peck();
    expect(maude.holding).toBe('lantern');
  });
  it('saves his news until she is near enough to hear it', () => {
    const { yard, maude, run, peck, go } = visit();
    go(byTheHood, 2);
    peck();
    run(4);
    // Off she goes, while he makes himself comfortable.
    go(out(-4, -7));
    run(25);
    expect(yard.soot.state).toBe('hood');
    expect(yard.soot.words).toBeNull();
    go(byTheHood, 2);
    expect(yard.soot.words?.lines[0]).toBe('Oh, that’s the stuff.');
    run(4);
    expect(yard.soot.words?.lines[0]).toBe('Oil’s behind the woodpile.');
    expect(maude.inReach).toBe('lantern');
  });
  it('goes round her on his way, wherever she stands', () => {
    for (const where of [out(-2.8, -16.9), out(0.6, -15.7), byTheHood]) {
      const { yard, run, peck, go } = visit();
      go(byTheHood, 2);
      peck();
      run(4);
      go(where);
      run(18);
      expect(yard.soot.state).toBe('hood');
    }
  });
});

describe('the porch lamp', () => {
  it('takes the jar, then the flame, and brings out the prints', () => {
    const { yard, maude, run, peck, go } = visit();
    go(byTheHood, 2);
    peck();
    run(20);
    expect(yard.soot.state).toBe('hood');
    peck();
    expect(maude.holding).toBe('lantern');
    // Dry, it doesn't take a flame: she puts the lantern down, and an empty peck only makes it creak.
    const byTheLamp = onHouse(0.1, 1.2);
    go(byTheLamp, 2.6);
    peck();
    expect(maude.holding).toBeNull();
    expect(yard.lamp.lit).toBe(false);
    maude.update({ x: 0, y: 0 }, FRAME, true);
    run(0.4);
    expect(yard.lamp.creaking).toBe(true);
    run(1.5);
    peck();
    expect(maude.holding).toBe('lantern');

    go(byTheJar, 1.2);
    peck();
    peck();
    expect(maude.holding).toBe('oil jar');
    go(byTheLamp, 2.6);
    peck();
    expect(maude.holding).toBeNull();
    expect(yard.lamp.filled).toBe(true);
    run(1);
    // In its ring, below the flame, and there for good.
    expect(yard.jar.group.position.y).toBeCloseTo(yard.lamp.gripHeight);
    expect(yard.jar.group.position.x).toBeCloseTo(yard.lamp.spot.x);
    expect(maude.inReach).toBeNull();

    go(byTheJar, 1.2);
    peck();
    expect(maude.holding).toBe('lantern');
    go(byTheLamp, 2.6);
    expect(yard.prints.count).toBe(0);
    peck();
    expect(yard.lamp.lit).toBe(true);
    expect(maude.holding).toBe('lantern');
    run(8);
    expect(yard.prints.count).toBeGreaterThan(25);
    expect(yard.atTheGate).toBe(false);
    go(out(0, -19.6));
    expect(yard.atTheGate).toBe(true);
  });
});

describe('hopping in the yard', () => {
  it('never takes her past Soot on the steps, or over the woodpile, the truck or the snow', () => {
    const { ground, maude, yard, lantern } = visit();
    // The few things in the yard that she may land on are never a way round anything else.
    const landings = ground.perches!.map(({ solid }) => solid);
    const others = { ...ground, solids: ground.solids.filter((solid) => !landings.includes(solid)) };
    const [hx, hz] = farm.house.at;
    const starts = [
      ...Object.values(errand.oddments).map(({ at: [x, z] }) => out(x + 0.95, z)),
      placedAt({ x: 0.3, z: 3.1 }, out(hx, hz), farm.house.turn), byTheJar,
      placedAt({ x: 0, z: 1.6 }, out(pile.x, pile.z), farm.woodpile.turn), out(2.3, -14.2), out(0, -4),
    ];
    for (const start of starts) {
      for (let way = 0; way < 16; way++) {
        const angle = (way / 16) * Math.PI * 2;
        maude.stand(start, angle);
        for (let i = 0; i < 150; i++) {
          maude.update({ x: Math.cos(angle), y: Math.sin(angle) }, FRAME, false, i % 25 === 0);
          yard.update({ maude: maude.motion.spot, holding: maude.holding, lantern: lantern.prop }, FRAME);
          const { x, z } = maude.motion.spot;
          const at = settle({ x, z }, BODY_RADIUS, others);
          expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(0.005);
        }
      }
    }
  });

  it.each(['pumpkin', 'tire', 'log'])('takes her onto the %s, where she sits if she keeps still, and off again', (name) => {
    const { maude, ground, run, go } = visit();
    const { x, z, solid } = ground.perches!.find((perch) => perch.name === name)!;
    const edge = solid.kind === 'circle' ? solid.radius : 0.24;
    go({ x: x + edge + BODY_RADIUS + 0.1, z }, -Math.PI / 2);
    expect(maude.hopInReach({ x: 0, y: 0 })).toBe(name);
    maude.update({ x: 0, y: 0 }, FRAME, false, true);
    run(3);
    expect(maude.state()).toMatchObject({ on: name, sitting: true, holding: 'lantern' });
    for (let i = 0; i < 60; i++) maude.update({ x: 1, y: 0 }, FRAME);
    expect(maude.state()).toMatchObject({ on: null, sitting: false });
    expect(free(maude.motion.spot, ground)).toBe(true);
  });
});
