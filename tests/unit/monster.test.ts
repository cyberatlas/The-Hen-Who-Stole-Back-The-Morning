import { describe, expect, it } from 'vitest';
import { placedAt, settle, type Spot } from '../../src/core/collide';
import { buildLantern } from '../../src/light/lantern';
import { Hen } from '../../src/puppet/hen';
import { BODY_RADIUS } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { openYard } from '../../src/rooms/yard/ground';
import { errand, farm } from '../../src/rooms/yard/layout';
import { GIANT, thrownFrom, TOO_BIG } from '../../src/rooms/yard/washing';
import { YardStory } from '../../src/rooms/yard/yardStory';
import { wickLines } from '../../src/story/wickLines';

const FRAME = 1 / 60;
const door = { x: layout.door.position[0], z: layout.door.position[2] };
const { washing } = errand;
/** From the washing line's own measurements to the world's. */
const byTheLine = (x: number, z: number): Spot => {
  const spot = placedAt({ x, z }, { x: washing.at[0], z: washing.at[1] }, washing.turn);
  return { x: door.x + spot.x, z: door.z + spot.z };
};
/** Turned towards the sheet. */
const TO_SHEET = washing.turn + Math.PI;

function visit() {
  const ground = coopGround();
  const yard = new YardStory(door, ground);
  openYard(ground, layout.door);
  const start = byTheLine(washing.rake.x, 3.6);
  const lantern = buildLantern({ position: [start.x, 0.5, start.z - 0.6], turn: 0 });
  const maude = new Hen({ ...start, heading: TO_SHEET }, ground, { x: 0, z: -1 }, [lantern.prop, ...yard.props], yard.fixtures);
  const said = new Set<string>();
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      maude.update({ x: 0, y: 0 }, FRAME);
      yard.update({ maude: maude.motion.spot, heading: maude.motion.heading, holding: maude.holding, lantern: lantern.prop }, FRAME);
      const words = yard.wick.words?.lines[0];
      if (words) said.add(words);
    }
  };
  const peck = () => {
    maude.update({ x: 0, y: 0 }, FRAME, true);
    run(1.2);
  };
  const go = (spot: Spot, heading = TO_SHEET) => {
    maude.stand(spot, heading);
    run(0.5);
  };
  peck();
  expect(maude.holding).toBe('lantern');
  return { ground, yard, lantern, maude, said, run, peck, go };
}

const atTheRake = byTheLine(washing.rake.x, washing.rake.z + 0.75);
/** Close to a lantern left at `wellBack`, and side on to the sheet. */
const atTheLight = byTheLine(washing.rake.x, 2.5);
const SIDE_ON = washing.turn + Math.PI / 2;
const wellBack = byTheLine(washing.rake.x, 3.9);

describe('the monster on the bedsheet', () => {
  it('grows as the light comes closer, and is gone without one', () => {
    const { x, z } = washing.rake;
    const sizes = [5, 4, 3, 2, 1.5].map((away) => thrownFrom({ x, z: z + away }).size);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    expect(sizes[0]).toBeLessThan(TOO_BIG);
    expect(sizes[4]).toBeGreaterThan(TOO_BIG);
    expect(thrownFrom({ x, z: 20 }).light).toBe(0);
    // Between the rake and the sheet, and behind it.
    expect(thrownFrom({ x, z: 0.6 }).size).toBe(0);
    expect(thrownFrom({ x, z: -1 }).light).toBe(0);
  });
  it('is not to be pecked with the lantern beside it, only from a light left further back', () => {
    const { yard, maude, peck, go, run, ground } = visit();
    go(atTheRake);
    const solids = ground.solids.length;
    // With a full beak a peck puts the lantern down, as everywhere else.
    peck();
    expect(maude.holding).toBeNull();
    peck();
    expect(yard.washing.unmasked).toBe(false);
    expect(yard.washing.scares).toBe(1);
    expect(yard.wick.words).toBe(wickLines.scared[0]);
    // The next one takes the lantern up again, so nobody gets stuck.
    peck();
    expect(maude.holding).toBe('lantern');

    go(wellBack);
    peck();
    expect(maude.holding).toBeNull();
    run(4);
    go(atTheRake);
    peck();
    expect(yard.washing.unmasked).toBe(true);
    expect(yard.wick.state).toBe('hiding');
    // The rake is out of her way, and there is nothing left to peck.
    expect(ground.solids.length).toBe(solids);
    run(2);
    expect(maude.atFixture).toBe(false);
  });
  it('cannot be found in the dark', () => {
    const { maude, yard, peck, go } = visit();
    go({ x: door.x - 5, z: door.z - 13 });
    peck();
    expect(maude.holding).toBeNull();
    go(atTheRake);
    expect(maude.atFixture).toBe(false);
    peck();
    expect(yard.washing.unmasked).toBe(false);
  });
  it('leaves room to walk past the truck, and all the way round', () => {
    const { ground } = visit();
    for (const [x, z] of [[-washing.halfWidth - 0.5, 0], [washing.halfWidth + 0.5, 0], [-0.35, -0.7], [-0.35, 0.55]]) {
      const spot = byTheLine(x, z);
      const free = settle(spot, BODY_RADIUS, ground);
      expect(Math.hypot(free.x - spot.x, free.z - spot.z)).toBeLessThan(1e-6);
    }
  });
});

describe('Wick', () => {
  function freed() {
    const all = visit();
    all.go(wellBack);
    all.peck();
    all.run(4);
    all.go(atTheRake);
    all.peck();
    all.run(1);
    all.go(atTheLight, SIDE_ON);
    all.run(2);
    return all;
  }
  it('calls from his sock, and helps a player who is stuck', () => {
    const { said, run, go } = visit();
    run(1);
    expect(said).toContain(wickLines.psst[0].lines[0]);
    run(8);
    go(atTheRake);
    run(30);
    expect(said).toContain('It got BIGGER!');
    expect(said).toContain('It grows when the light’s close.');
  });
  it('stays in his sock until Maude is a giant on the sheet', () => {
    const { yard, said, run, go, peck } = visit();
    go(wellBack);
    peck();
    go(atTheLight, SIDE_ON);
    run(3);
    // While the monster is up, her own shadow is no comfort.
    expect(yard.washing.giant).toBe(false);
    go(atTheRake);
    peck();
    run(28);
    expect(yard.washing.hers.size).toBeLessThan(GIANT);
    expect(yard.wick.state).toBe('hiding');
    expect(said).toContain(wickLines.bigIdea[0].lines[0]);
    go(atTheLight, SIDE_ON);
    run(1.2);
    expect(yard.washing.giant).toBe(true);
    expect(yard.wick.words).toBe(wickLines.giant[0]);
    expect(yard.wick.state).toBe('greeting');
  });
  it('introduces himself beside her, with the camera on the two of them', () => {
    const { yard, maude, said, run } = freed();
    run(6);
    expect(yard.washing.onStage).toBe(true);
    expect(said).toContain(wickLines.hello[0].lines[0]);
    const { x, z } = yard.wick.group.position;
    expect(Math.hypot(x - maude.motion.spot.x, z - maude.motion.spot.z)).toBeLessThan(0.9);
    run(20);
    expect(yard.wick.state).toBe('free');
    expect(yard.washing.onStage).toBe(false);
  });
  it('comes along with the lantern and says what is wrong with the porch', () => {
    const { yard, lantern, maude, said, run, peck, go } = freed();
    go(byTheLine(washing.rake.x, 4.2));
    run(20);
    expect(said).toContain(wickLines.hello[1].lines[0]);
    expect(said).toContain(wickLines.wants[0].lines[0]);
    peck();
    expect(maude.holding).toBe('lantern');
    go({ x: door.x - 1, z: door.z - 6 }, Math.PI);
    run(4);
    const { x, z } = yard.wick.group.position;
    expect(Math.hypot(x - lantern.prop.spot.x, z - lantern.prop.spot.z)).toBeLessThan(1.6);
  });
  it('says again that she may poke it, to a player who has not', () => {
    const { said, run, go, peck } = visit();
    go(wellBack);
    peck();
    run(12);
    expect(said).toContain(wickLines.ready[0].lines[0]);
    said.clear();
    go(atTheRake);
    run(17);
    expect(said).toContain(wickLines.ready[0].lines[0]);
  });
  it('has something else to say if she has lit the lamp without him', () => {
    const { yard, said, run, go, peck } = visit();
    go(wellBack);
    peck();
    go(atTheRake);
    peck();
    yard.lamp.lit = true;
    go(atTheLight, SIDE_ON);
    run(24);
    expect(yard.wick.state).toBe('free');
    expect(said).toContain(wickLines.helloLit[2].lines[0]);
    expect(said).toContain(wickLines.tinkLit[0].lines[0]);
    expect(said).not.toContain(wickLines.hello[2].lines[0]);
    expect(said).not.toContain(wickLines.wants[0].lines[0]);
  });
  it('leans towards the porch first, and towards the truck once she has met Soot', () => {
    const { yard, lantern, run, peck, go } = freed();
    go(byTheLine(washing.rake.x, 4.2));
    run(26);
    peck();
    /** Which way he leans on the whole, compared with the way to a place. */
    const leansTo = (goal: Spot) => {
      let sum = 0;
      for (let i = 0; i < 200; i++) {
        run(0.1);
        const { x, z } = lantern.prop.spot;
        const { position } = yard.wick.group;
        sum += ((position.x - x) * (goal.x - x) + (position.z - z) * (goal.z - z)) / Math.hypot(goal.x - x, goal.z - z);
      }
      return sum / 200;
    };
    go({ x: door.x - 0.5, z: door.z - 8 }, Math.PI);
    expect(yard.soot.met).toBe(false);
    expect(leansTo(yard.lamp.spot)).toBeGreaterThan(0.15);
    const onHouse = placedAt({ x: 0.3, z: 3 }, { x: farm.house.at[0], z: farm.house.at[1] }, farm.house.turn);
    go({ x: door.x + onHouse.x, z: door.z + onHouse.z }, Math.PI);
    run(9);
    expect(yard.soot.met).toBe(true);
    expect(leansTo({ x: yard.hood.top.x, z: yard.hood.top.z })).toBeGreaterThan(0.15);
  });
  it('hints at each step from the sock to the truck, and again later if she is still looking', () => {
    const { yard, maude, said, run, peck, go } = freed();
    const inYard = (x: number, z: number): Spot => ({ x: door.x + x, z: door.z + z });
    const heard = (topic: keyof typeof wickLines) => said.has(wickLines[topic][0].lines[0]);
    go(byTheLine(washing.rake.x, 4.2));
    run(32);
    peck();
    go(inYard(-2, -13), Math.PI);
    run(40);
    expect(heard('nudgePorch')).toBe(true);
    said.clear();
    run(70);
    expect(heard('nudgePorch')).toBe(false);
    run(60);
    expect(heard('nudgePorch')).toBe(true);
    const onHouse = placedAt({ x: 0.3, z: 3 }, { x: farm.house.at[0], z: farm.house.at[1] }, farm.house.turn);
    go(inYard(onHouse.x, onHouse.z), Math.PI);
    run(30);
    expect(heard('nudgeSoot')).toBe(true);
    // Beside the truck, but not quite.
    go(inYard(0.6, -14.2), Math.PI / 2);
    peck();
    run(13);
    expect(maude.holding).toBeNull();
    expect(yard.hood.warmth).toBe(0);
    expect(heard('closer')).toBe(true);
    peck();
    go(inYard(2.3, -14.2), 1.9);
    run(10);
    // She gets a chance to think of it herself.
    expect(heard('stay')).toBe(false);
    run(11);
    expect(heard('stay')).toBe(true);
    peck();
    run(5);
    expect(heard('melting')).toBe(true);
    run(12);
    expect(yard.soot.state).toBe('hood');
    run(40);
    expect(heard('nudgeOil')).toBe(true);
  });
  it('never says more than two short lines at once', () => {
    for (const cards of Object.values(wickLines)) for (const { lines } of cards) for (const line of lines) expect(line.length).toBeLessThan(34);
  });
});
