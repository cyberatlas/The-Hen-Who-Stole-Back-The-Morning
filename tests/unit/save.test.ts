import { describe, expect, it } from 'vitest';
import { SaveFile, type Store } from '../../src/core/save';
import { chapterOneFrom, further, NOTHING_YET } from '../../src/story/chapterOne';
import { chapterTwoFrom } from '../../src/story/chapterTwo';
import { ditchPlan } from '../../src/rooms/stubble/ditchLayout';
import { Course, DitchLight } from '../../src/rooms/stubble/ditchLight';

function memory(): Store & { kept: Map<string, string> } {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  };
}

describe('the save', () => {
  it('keeps each chapter’s part, for the next visit', () => {
    const store = memory();
    new SaveFile('hen', store).write('chapter1', { door: true });
    new SaveFile('hen', store).write('chapter2', { crossed: true });
    const next = new SaveFile('hen', store);
    expect(next.read('chapter1')).toEqual({ door: true });
    expect(next.read('chapter2')).toEqual({ crossed: true });
  });

  it('forgets every chapter when asked', () => {
    const save = new SaveFile('hen', memory());
    save.write('chapter1', { door: true });
    save.clear();
    expect(save.read('chapter1')).toBeUndefined();
  });

  it('plays on without storage, or with storage that is full or damaged', () => {
    const full: Store = {
      getItem: () => '{not a save',
      setItem: () => { throw new Error('full'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    for (const save of [new SaveFile('hen', null), new SaveFile('hen', full)]) {
      expect(() => save.write('chapter1', { door: true })).not.toThrow();
      expect(() => save.clear()).not.toThrow();
      expect(save.read('chapter1')).toBeUndefined();
    }
  });

  it('starts over from a save of another version', () => {
    const store = memory();
    store.kept.set('hen', JSON.stringify({ version: 99, parts: { chapter1: { door: true } } }));
    expect(new SaveFile('hen', store).read('chapter1')).toBeUndefined();
  });
});

describe('Chapter 1’s progress', () => {
  it('reads only what makes sense', () => {
    expect(chapterOneFrom(undefined)).toEqual(NOTHING_YET);
    expect(chapterOneFrom({ door: true, oil: 'yes', noticed: ['home', 3], extra: true })).toEqual({ ...NOTHING_YET, door: true, noticed: ['home'] });
  });

  it('never undoes what was done', () => {
    const before = { ...NOTHING_YET, door: true, noticed: ['home'] };
    const now = { ...NOTHING_YET, oil: true, noticed: ['moth'] };
    expect(further(before, now)).toEqual({ ...NOTHING_YET, door: true, oil: true, noticed: ['home', 'moth'] });
  });
});

describe('Chapter 2’s progress', () => {
  it('starts with nothing, and drops what makes no sense', () => {
    expect(chapterTwoFrom(undefined)).toEqual({ there: false, gate: false, finished: false, taleTold: false, crossing: null });
    expect(chapterTwoFrom({ there: 'yes', crossing: { safe: 2, found: ['first', 4], straw: { x: 1 }, tins: [1, 'two'] } }).crossing)
      .toMatchObject({ safe: 2, found: ['first'], straw: null, tins: [1, 0], asleep: false });
  });

  it('puts the snow back on the ice as it was scratched', () => {
    const ice = () => new DitchLight(new Course(ditchPlan.course), ditchPlan.drifts);
    const before = ice();
    const drift = before.course.at(2.5);
    // Light has been near enough for this stretch to show.
    before.shown = 4;
    for (let i = 0; i < 6; i++) before.scratch(drift, 0.21);
    const after = ice();
    after.resume(before.left, before.shown, before.shownFrom);
    expect(after.left).toBe(before.left);
    expect(after.deepAt(2.5)).toBeLessThan(ice().deepAt(2.5));
  });
});
