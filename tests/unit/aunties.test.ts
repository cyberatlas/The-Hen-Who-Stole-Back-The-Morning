import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { Ground } from '../../src/core/collide';
import { auntieDesigns, buildAuntie, poseAuntie } from '../../src/puppet/aunties';
import { auntieSounds, auntieVoice } from '../../src/puppet/auntieVoice';
import { Hopper } from '../../src/puppet/hop';
import { Walker } from '../../src/puppet/walk';
import { coopGround } from '../../src/rooms/coop/ground';
import { layout } from '../../src/rooms/coop/layout';
import { auntieLines, gossip, type AuntieCard, type AuntieName } from '../../src/story/auntieLines';
import { Gossip, type News } from '../../src/story/gossip';

const quiet: News = {
  holding: null, clonk: false, doorOpen: false, on: null, sitting: false, outside: false, warmth: 1, lampLit: false, busy: false, rescued: false,
};

/** Lets time pass, and returns the first line of every card that came up. */
function listen(aunties: Gossip, seconds: number, news: Partial<News> = {}): string[] {
  const heard: string[] = [];
  let last: AuntieCard | null = aunties.words;
  for (let time = 0; time < seconds; time += 1 / 30) {
    aunties.update({ ...quiet, ...news }, 1 / 30);
    if (aunties.words && aunties.words !== last) heard.push(aunties.words.lines[0]);
    last = aunties.words;
  }
  return heard;
}
const firsts = (chat: readonly AuntieCard[]) => chat.map(({ lines }) => lines[0]);

/** Aunties who have already said what is the matter. */
function acquainted(): Gossip {
  const aunties = new Gossip();
  aunties.greet();
  expect(listen(aunties, 25)).toEqual(firsts(auntieLines.greeting));
  return aunties;
}

describe('what the Aunties say', () => {
  it('fits on a card, two short lines at most', () => {
    for (const card of [...Object.values(auntieLines), ...gossip].flat() as AuntieCard[]) {
      expect(card.lines.length).toBeLessThanOrEqual(2);
      for (const line of card.lines) expect(line.length, line).toBeLessThanOrEqual(32);
    }
  });

  it('says where an egg goes, however long the lamp takes, and once', () => {
    const aunties = acquainted();
    listen(aunties, 1, { outside: true, lampLit: true, egg: true });
    const heard = listen(aunties, 40, { lampLit: true, egg: true });
    expect(heard).toEqual([...firsts(auntieLines.lampLit), ...firsts(auntieLines.egg)]);
    expect(listen(aunties, 10, { lampLit: true, windows: 1 })).toEqual(firsts(auntieLines.window));
  });

  it('tells the tale of Chapter 2 once, all the way through', () => {
    const aunties = new Gossip();
    const tale = firsts(auntieLines.stubble);
    // She walks out in the middle, so they start again when she is back.
    expect(listen(aunties, 5, { tale: true })).toEqual(tale.slice(0, 2));
    listen(aunties, 1, { tale: true, outside: true });
    expect(aunties.told).toBe(false);
    expect(listen(aunties, 20, { tale: true, moth: true })).toEqual([...tale, ...firsts(auntieLines.moth)]);
    expect(aunties.told).toBe(true);
    expect(listen(aunties, 20, { tale: true })).not.toContain(tale[0]);
  });

  it('lets a peck at the roost hurry the tale along', () => {
    const aunties = new Gossip();
    listen(aunties, 1, { tale: true });
    aunties.poke({ ...quiet, tale: true });
    expect(listen(aunties, 1, { tale: true })).toEqual([auntieLines.stubble[1].lines[0]]);
  });

  it('starts with the porch lamp, once', () => {
    const aunties = acquainted();
    aunties.greet();
    expect(listen(aunties, 20)).toEqual([]);
  });

  it('waits for Reginald to finish', () => {
    const aunties = new Gossip();
    aunties.greet();
    expect(listen(aunties, 5, { busy: true })).toEqual([]);
    expect(listen(aunties, 2)).toEqual([auntieLines.greeting[0].lines[0]]);
  });

  it('tells her what comes next when she pokes the roost, and then gossips', () => {
    const aunties = acquainted();
    aunties.poke(quiet);
    expect(listen(aunties, 12)).toEqual(firsts(auntieLines.lantern));
    aunties.poke(quiet);
    expect(listen(aunties, 12)).toEqual(firsts(gossip[0]));
    aunties.poke({ ...quiet, doorOpen: true });
    expect(listen(aunties, 12, { doorOpen: true })).toEqual(firsts(auntieLines.outside));
  });

  it('gets round to every bit of gossip', () => {
    const aunties = acquainted();
    const heard = new Set<string>();
    for (let i = 0; i < 12; i++) {
      aunties.poke(quiet);
      for (const line of listen(aunties, 12)) heard.add(line);
    }
    for (const chat of gossip) expect(heard).toContain(chat[0].lines[0]);
  });

  it('is hurried along by another poke', () => {
    const aunties = new Gossip();
    aunties.greet();
    listen(aunties, 1.5);
    aunties.poke(quiet);
    expect(listen(aunties, 0.5)).toEqual([auntieLines.greeting[1].lines[0]]);
  });

  it('with a full beak she gets an answer once, and can then put the lantern down', () => {
    const aunties = acquainted();
    const news = { ...quiet, holding: 'lantern' };
    listen(aunties, 10, news);
    expect(aunties.answers(news)).toBe(true);
    aunties.poke(news);
    expect(listen(aunties, 10, news)).toEqual(firsts(auntieLines.latch));
    expect(aunties.answers(news)).toBe(false);
  });

  it('remarks on each thing once, and never before the greeting', () => {
    const strangers = new Gossip();
    expect(listen(strangers, 5, { on: 'crate' })).toEqual([]);
    const aunties = acquainted();
    expect(listen(aunties, 12, { on: 'crate' })).toEqual(firsts(auntieLines.crate));
    expect(listen(aunties, 12, { holding: 'lantern', on: 'pail' })).toEqual([...firsts(auntieLines.pail), ...firsts(auntieLines.tookLantern)]);
    expect(listen(aunties, 12, { on: 'crate' })).toEqual([]);
  });

  it('says nothing while she is out, and greets her when she is back', () => {
    const aunties = acquainted();
    expect(listen(aunties, 5, { outside: true, doorOpen: true })).toEqual([]);
    expect(listen(aunties, 8)).toEqual(firsts(auntieLines.home));
    listen(aunties, 1, { outside: true });
    expect(listen(aunties, 8, { warmth: 0.3 })).toEqual(firsts(auntieLines.homeCold));
    listen(aunties, 1, { outside: true });
    expect(listen(aunties, 10, { lampLit: true })).toEqual(firsts(auntieLines.lampLit));
  });

  it('call after her when she goes out without her light, once each time', () => {
    const aunties = acquainted();
    const out = { outside: true, doorOpen: true, lanternIn: true };
    expect(listen(aunties, 0.3, out)).toEqual([]);
    expect(listen(aunties, 1, out)).toEqual(firsts(auntieLines.forgot));
    expect(aunties.calling).toBe(true);
    expect(listen(aunties, 20, out)).toEqual([]);
    expect(aunties.calling).toBe(false);
    listen(aunties, 10);
    expect(listen(aunties, 5, out)).toEqual(firsts(auntieLines.forgot));
    // With the porch lamp lit she may go as she likes.
    listen(aunties, 20, { lampLit: true });
    expect(listen(aunties, 5, { ...out, lampLit: true })).toEqual([]);
  });

  it('notices the moth she brings home, once', () => {
    const aunties = acquainted();
    listen(aunties, 1, { outside: true });
    expect(listen(aunties, 12, { moth: true })).toEqual(firsts(auntieLines.moth));
    listen(aunties, 1, { outside: true });
    expect(listen(aunties, 12, { moth: true })).toEqual(firsts(auntieLines.home));
  });

  it('goes quiet when she sits in her old nest box, and then changes the subject, once', () => {
    const aunties = acquainted();
    const there = { on: 'oldNest', sitting: true };
    aunties.poke(quiet);
    expect(listen(aunties, 4.5, there)).toEqual([]);
    expect(aunties.hushed).toBe(true);
    expect(listen(aunties, 14, there)).toEqual(firsts(auntieLines.oldNest));
    listen(aunties, 1);
    expect(aunties.hushed).toBe(false);
    expect(listen(aunties, 14, there)).toEqual([]);
  });
});

describe('the Aunties themselves', () => {
  const names = layout.aunties.map(({ name }) => name);

  it('have nothing gold on them', () => {
    for (const name of names) {
      for (const [part, value] of Object.entries(auntieDesigns[name].colors!)) {
        const { h, s } = new THREE.Color(typeof value === 'object' ? value.color : value).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
        expect(h * 360 > 34 && h * 360 < 62 && s > 0.35, `${name} ${part}`).toBe(false);
      }
    }
  });

  it('sit on the pole, and settle back after a shake', () => {
    for (const name of names) {
      const auntie = buildAuntie(name, 1, 0.06);
      const mood = { look: 0, tip: 0, tilt: 0, talking: false, shaken: null, braced: false };
      poseAuntie(auntie, name, 5, mood);
      const still = auntie.puppet.joints.wingRight.rotation.z;
      poseAuntie(auntie, name, 5, { ...mood, shaken: 0 });
      expect(auntie.puppet.joints.wingRight.rotation.z).toBeGreaterThan(still + 0.5);
      poseAuntie(auntie, name, 5, mood);
      expect(auntie.puppet.joints.wingRight.rotation.z).toBe(still);
    }
  });

  it('each have a voice of their own, never too loud', () => {
    for (const name of Object.keys(auntieSounds) as (AuntieName | 'flutter')[]) {
      const samples = auntieVoice(name)(22050);
      expect(samples.every((value) => Math.abs(value) <= 1)).toBe(true);
      expect(samples.some((value) => Math.abs(value) > 0.05)).toBe(true);
    }
  });
});

describe('Maude’s old nest box', () => {
  const step = 1 / 60;
  function hopIn(ground: Ground) {
    const old = ground.perches!.find(({ name }) => name === 'oldNest')!;
    const walker = new Walker({ x: -2.3, z: old.z }, -Math.PI / 2, ground, { x: 0, z: -1 });
    const hopper = new Hopper(walker, ground, () => {});
    hopper.ask();
    for (let i = 0; i < 60; i++) hopper.update({ x: 0, y: 0 }, false, step);
    return { hopper, walker };
  }

  it('takes her in, sits her down at once, and lets her out into the room', () => {
    const { hopper, walker } = hopIn(coopGround());
    expect(hopper.perch?.name).toBe('oldNest');
    expect(hopper.sitting).toBe(true);
    expect(hopper.facesOut).toBeCloseTo(Math.PI / 2);
    for (let i = 0; i < 120 && (hopper.perch || hopper.airborne); i++) hopper.update({ x: 1, y: 0 }, false, step);
    expect(hopper.perch).toBeNull();
    expect(walker.spot.x).toBeGreaterThan(layout.nestBoxes.position[0] + layout.nestBoxes.depth);
  });
});
