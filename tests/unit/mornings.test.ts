import { describe, expect, it } from 'vitest';
import { settle } from '../../src/core/collide';
import { outline } from '../../src/rooms/mornings/egg';
import { places } from '../../src/rooms/mornings/places';
import { bankAt } from '../../src/rooms/stubble/snow';
import { stubbleGround } from '../../src/rooms/stubble/field';
import { CHAPTERS, EACH, mornings, Remembered } from '../../src/story/mornings';

describe('the remembered mornings', () => {
  it('has a hiding place and a window for every egg', () => {
    const hidden = Object.values(places).flat().map(({ name }) => name);
    expect([...hidden].sort()).toEqual(mornings.map(({ name }) => name).sort());
    for (let chapter = 1; chapter <= CHAPTERS; chapter++) expect(mornings.filter((one) => one.chapter === chapter).length).toBeLessThanOrEqual(EACH);
  });

  it('never gives away that anything is missing from the top window', () => {
    expect(mornings.map(({ name }) => name as string)).not.toContain('tallow');
  });

  it('hides those in the field where she can reach them', () => {
    const ground = stubbleGround();
    for (const { at } of places.field) {
      const free = settle(at, 0.13, ground);
      expect(Math.hypot(free.x - at.x, free.z - at.z)).toBeLessThan(1e-6);
      expect(bankAt(at)).toBe(0);
    }
  });

  it('is an egg: fatter below the middle, and closed at both ends', () => {
    expect(outline(-0.4)[0]).toBeGreaterThan(outline(0.4)[0]);
    expect(outline(1)[0]).toBe(0);
    expect(outline(-1, 2)).toEqual([0, -1]);
  });
});

describe('what Maude has found', () => {
  it('goes under her first and then onto the shelf, one at a time', () => {
    const eggs = new Remembered();
    expect(eggs.shelve()).toBeNull();
    eggs.find('owl');
    eggs.find('soot');
    eggs.find('owl');
    expect(eggs.tucked).toEqual(['owl', 'soot']);
    expect(eggs.shelve()).toBe('owl');
    expect(eggs.progress).toEqual({ found: ['owl', 'soot'], shelved: ['owl'] });
    expect(eggs.tucked).toEqual(['soot']);
  });

  it('comes back from a save, and shrugs at a damaged one', () => {
    const eggs = new Remembered();
    eggs.resume({ found: ['soot', 'nobody', 4], shelved: ['soot', 'owl'] });
    expect(eggs.progress).toEqual({ found: ['soot'], shelved: ['soot'] });
    for (const bad of [null, 'soot', { found: 'soot' }, { shelved: ['owl'] }]) {
      const none = new Remembered();
      none.resume(bad);
      expect(none.progress).toEqual({ found: [], shelved: [] });
    }
  });
});
