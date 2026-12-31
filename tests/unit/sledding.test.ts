import { describe, expect, it } from 'vitest';
import { ground, HALF, LENGTH, middle, obstacles, things } from '../../src/rooms/sledding/course';
import { pilot } from '../../src/rooms/sledding/pilot';
import { LOSES, Run, type News } from '../../src/rooms/sledding/run';

function play(steer: (run: Run) => { push: number; hop: boolean }, rate = 60): { run: Run; news: News[] } {
  const run = new Run();
  const news: News[] = [];
  run.go();
  for (let i = 0; i < rate * 120 && !run.over; i++) {
    const { push, hop } = steer(run);
    news.push(...run.update(push, hop, 1 / rate));
  }
  return { run, news };
}
const count = (news: News[], what: News['what']) => news.filter((one) => one.what === what).length;

describe('the sledding slope', () => {
  it('waits until she sets off', () => {
    const run = new Run();
    const { s } = run;
    run.update(1, true, 1);
    expect(run.s).toBe(s);
  });

  it('can be cleared by somebody who steers well', () => {
    const { run, news } = play(pilot);
    expect(run.over).toBe(true);
    expect(count(news, 'bumps')).toBe(0);
    expect(run.load.length).toBeGreaterThanOrEqual(things.length - 1);
  });

  it('is short', () => {
    const { run } = play(pilot);
    expect(run.time).toBeGreaterThan(28);
    expect(run.time).toBeLessThan(45);
  });

  it('always gets to the bottom, whatever she does', () => {
    for (const push of [-1, 0, 1]) {
      const { run } = play(() => ({ push, hop: false }));
      expect(run.over).toBe(true);
      expect(Math.abs(run.x - middle(LENGTH))).toBeLessThan(HALF + 1.6);
    }
  });

  it('takes three things for a bump, and spins her round if she has none', () => {
    const run = new Run();
    run.go();
    run.load.push(0, 1, 2, 3, 4);
    run.s = obstacles[0].s - 2;
    run.x = middle(run.s);
    run.y = ground(run.x, run.s);
    run.speed = 8;
    const news: News[] = [];
    while (run.s < obstacles[0].s) news.push(...run.update(0, false, 1 / 60));
    expect(news.find(({ what }) => what === 'bumps')).toMatchObject({ loses: [2, 3, 4] });
    expect(run.load).toHaveLength(5 - LOSES);
    const empty = new Run();
    empty.go();
    empty.s = obstacles[0].s - 1;
    empty.x = middle(empty.s);
    empty.y = ground(empty.x, empty.s);
    empty.speed = 8;
    while (empty.s < obstacles[0].s) empty.update(0, false, 1 / 60);
    expect(empty.spin).toBeGreaterThan(0);
  });

  it('lets a short tower be thrown about, and a tall one topple', () => {
    const wild = (size: number) => {
      const run = new Run();
      run.go();
      run.s = 24;
      run.x = middle(24);
      run.y = ground(run.x, 24);
      run.speed = 8;
      for (let i = 0; i < size; i++) run.load.push(17 - i);
      const news: News[] = [];
      while (run.s < 41) news.push(...run.update(Math.floor(run.time / 0.45) % 2 ? 1 : -1, false, 1 / 60));
      return count(news, 'spills');
    };
    expect(wild(4)).toBe(0);
    expect(wild(14)).toBeGreaterThan(0);
  });

  it('plays much the same on a slow machine', () => {
    const { run } = play(pilot, 20);
    expect(run.over).toBe(true);
    expect(run.load.length).toBeGreaterThan(things.length - 5);
  });
});
