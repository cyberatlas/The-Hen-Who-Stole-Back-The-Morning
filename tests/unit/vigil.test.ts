import { describe, expect, it } from 'vitest';
import { hill } from '../../src/rooms/hill/layout';
import { HUSH, LENGTH, Vigil, type Doing } from '../../src/rooms/hill/vigil';

const marks = hill.parties.map(({ at }) => at);
const still: Doing = { sitting: true, restless: false, resting: false };
const step = 1 / 60;

function run(vigil: Vigil, doing: Doing, seconds: number): void {
  for (let left = seconds; left > 1e-6; left -= step) vigil.update(doing, step);
}
function until(vigil: Vigil, held: number): void {
  while (vigil.held < held && vigil.morning === null) vigil.update(still, step);
}

describe('holding still on the egg', () => {
  it('hatches it in well under two minutes, and never by accident', () => {
    const vigil = new Vigil(marks);
    run(vigil, still, LENGTH - 1);
    expect(vigil.morning).toBeNull();
    run(vigil, still, 4);
    expect(vigil.morning).not.toBeNull();
    // An iPad that nobody touches goes dark after two minutes.
    expect(LENGTH).toBeLessThan(115);
  });

  it('only counts while she sits and is left alone', () => {
    const vigil = new Vigil(marks);
    run(vigil, { ...still, sitting: false }, 20);
    run(vigil, { ...still, restless: true }, 20);
    expect(vigil.held).toBe(0);
  });

  it('dims the egg at once for a fidget, and stirs up the wind', () => {
    const vigil = new Vigil(marks);
    until(vigil, 30);
    const { glow, wind } = vigil;
    run(vigil, { ...still, restless: true }, 0.35);
    expect(vigil.glow).toBeLessThan(glow * 0.6);
    expect(vigil.wind).toBeGreaterThan(wind * 2);
    expect(vigil.fidgets).toBe(1);
    run(vigil, still, 5);
    expect(vigil.glow).toBeGreaterThan(glow * 0.95);
  });

  it('never sends a friend home again, whatever the player does', () => {
    const vigil = new Vigil(marks);
    until(vigil, marks[2] + 3);
    run(vigil, { ...still, restless: true }, 60);
    expect(vigil.held).toBe(marks[2]);
    run(vigil, { ...still, sitting: false }, 60);
    expect(vigil.held).toBe(marks[2]);
  });

  it('with a hand resting, waits for the hand and takes nothing away', () => {
    const vigil = new Vigil(marks);
    vigil.way = 'resting';
    run(vigil, still, 5);
    expect(vigil.held).toBe(0);
    run(vigil, { ...still, resting: true }, 12);
    const { held } = vigil;
    expect(held).toBeGreaterThan(10);
    run(vigil, still, 5);
    expect(vigil.held).toBe(held);
    expect(vigil.fidgets).toBe(0);
  });

  it('goes quiet before the last one comes, and glows again after that', () => {
    const vigil = new Vigil(marks);
    until(vigil, HUSH.from - 1);
    expect(vigil.knocks).not.toBeNull();
    const { glow } = vigil;
    until(vigil, HUSH.silent + 1);
    expect(vigil.knocks).toBeNull();
    expect(vigil.glow).toBeLessThan(glow / 2);
    expect(vigil.wind).toBeLessThan(0.1);
    expect(marks[marks.length - 1]).toBeGreaterThan(HUSH.silent);
    until(vigil, LENGTH - 1);
    expect(vigil.glow).toBeGreaterThan(0.9);
    expect(vigil.knocks).not.toBeNull();
  });

  it('blows a gust between friends, not over somebody who is speaking', () => {
    const vigil = new Vigil(marks);
    let most = 0;
    while (vigil.morning === null) {
      vigil.update(still, step);
      most = Math.max(most, vigil.gust);
    }
    expect(most).toBeGreaterThan(0.95);
    expect(vigil.gust).toBe(0);
  });
});
