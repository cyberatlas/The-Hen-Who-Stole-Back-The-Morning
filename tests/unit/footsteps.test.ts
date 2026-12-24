import { afterEach, describe, expect, it, vi } from 'vitest';
import { seeded } from '../../src/core/random';
import { Sound } from '../../src/core/sound';
import { Footfall, footAt } from '../../src/footsteps/footfall';
import { styles, surfaces } from '../../src/footsteps/styles';
import { Takes } from '../../src/footsteps/takes';
import { footstep, landing, loudness, TAKES } from '../../src/footsteps/voice';
import { designs } from '../../src/puppet/designs';
import { buildMaudeForRoom } from '../../src/puppet/maude';
import { STRIDE } from '../../src/puppet/poses';
import { layout } from '../../src/rooms/coop/layout';
import { surfaceAt } from '../../src/rooms/surface';
import { farm } from '../../src/rooms/yard/layout';
import { WALK_SPEED } from '../../src/puppet/walk';

const RATE = 44100;
const all = styles.flatMap((style) => surfaces.map((surface) => ({
  name: `${style.id} ${surface}`,
  takes: Array.from({ length: TAKES }, (_, take) => footstep(style, surface, take, RATE)),
})));

describe('footsteps', () => {
  it('never clip, and start and end in silence', () => {
    for (const { name, takes } of all) {
      for (const take of takes) {
        expect(take.every((sample) => Math.abs(sample) <= 0.71), name).toBe(true);
        expect(Math.abs(take[0]), name).toBeLessThan(0.02);
        expect(Math.abs(take[take.length - 1]), name).toBeLessThan(0.001);
      }
    }
  });

  it('are about equally loud on every ground and in every style, so none wins by shouting', () => {
    const levels = all.map(({ takes }) => takes.reduce((sum, take) => sum + loudness(take, RATE), 0) / TAKES);
    expect(Math.max(...levels) / Math.min(...levels)).toBeLessThan(1.35);
  });

  it('come in eight takes that really differ', () => {
    for (const { name, takes } of all) {
      for (let a = 0; a < TAKES; a++) {
        for (let b = a + 1; b < TAKES; b++) expect(alike(takes[a], takes[b]), `${name} ${a} ${b}`).toBeLessThan(0.97);
      }
    }
  });

  it('come out the same on every load', () => {
    expect(footstep(styles[0], 'snow', 3, RATE)).toEqual(footstep(styles[0], 'snow', 3, RATE));
  });
});

describe('a landing after a hop', () => {
  it('is firmer than a step, never clips, and starts and ends in silence', () => {
    const mix = styles.find(({ id }) => id === 'mix')!;
    for (const surface of surfaces) {
      const sound = landing(mix, surface, 6, RATE);
      expect(loudness(sound, RATE), surface).toBeGreaterThan(loudness(footstep(mix, surface, 6, RATE), RATE) * 1.1);
      expect(sound.every((sample) => Math.abs(sample) <= 0.71), surface).toBe(true);
      expect(Math.abs(sound[0]), surface).toBeLessThan(0.02);
      expect(Math.abs(sound[sound.length - 1]), surface).toBeLessThan(0.001);
    }
  });
});

/** 1 for the same sound, whatever its loudness. */
function alike(a: Float32Array, b: Float32Array): number {
  let [both, one, other] = [0, 0, 0];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const [x, y] = [a[i] ?? 0, b[i] ?? 0];
    both += x * y;
    one += x * x;
    other += y * y;
  }
  return Math.abs(both) / Math.sqrt(one * other);
}

describe('takes', () => {
  it('never come twice in a row, and all get their turn', () => {
    const takes = new Takes(TAKES, seeded(5));
    const counts = new Array<number>(TAKES).fill(0);
    let last = -1;
    for (let i = 0; i < 8000; i++) {
      const next = takes.next();
      expect(next).not.toBe(last);
      counts[next] += 1;
      last = next;
    }
    expect(Math.min(...counts)).toBeGreaterThan(800);
  });
});

describe('footfall', () => {
  it('lands her feet in turn, five times a second at a full walk', () => {
    const footfall = new Footfall();
    const feet: string[] = [];
    for (let frame = 1; frame <= 600; frame++) {
      const foot = footfall.update((frame / 60) * WALK_SPEED);
      if (foot) feet.push(foot);
    }
    expect(feet).toHaveLength(Math.floor((10 * WALK_SPEED) / (STRIDE / 2)));
    feet.forEach((foot, i) => expect(foot).toBe(i % 2 ? 'right' : 'left'));
  });

  it('says nothing while she stands still', () => {
    const footfall = new Footfall(1);
    expect(footfall.update(1)).toBeNull();
  });
});

describe('sound', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lets a step play over Reginald, while a new line of his still cuts off the last', () => {
    const sources: { stop: ReturnType<typeof vi.fn> }[] = [];
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      destination = {};
      createBufferSource() {
        const source = { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
        sources.push(source);
        return source;
      }
    });
    vi.stubGlobal('AudioBuffer', class {
      copyToChannel() {}
    });
    const page = Object.assign(new EventTarget(), { document: new EventTarget() });
    const sound = new Sound(page as unknown as Window);
    page.dispatchEvent(new Event('click'));
    const make = () => new Float32Array(8);

    sound.play('crow', make);
    sound.playOver('step 1', make);
    sound.playOver('step 2', make);
    expect(sources).toHaveLength(3);
    for (const { stop } of sources) expect(stop).not.toHaveBeenCalled();
    sound.play('mutter', make);
    expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(sources[1].stop).not.toHaveBeenCalled();
  });
});

describe('the ground underfoot', () => {
  const [doorX, , doorZ] = layout.door.position;

  it('is straw by the nest, then boards, the step, snow and the porch', () => {
    expect(surfaceAt({ x: layout.nest.position[0] + 1, z: layout.nest.position[2] })).toBe('straw');
    expect(surfaceAt({ x: 2, z: 2 })).toBe('boards');
    expect(surfaceAt({ x: doorX, z: doorZ - 1 })).toBe('porch');
    expect(surfaceAt({ x: doorX, z: doorZ - 6 })).toBe('snow');
    const [houseX, houseZ] = farm.house.at;
    expect(surfaceAt({ x: doorX + houseX, z: doorZ + houseZ + 0.8 })).toBe('porch');
  });

  it('is under each foot on its own side, a little ahead', () => {
    const [left, right] = (['left', 'right'] as const).map((foot) => footAt({ x: 0, z: 0 }, 0, foot));
    // The same sides as the puppet's legs.
    const { hipLeft, hipRight } = buildMaudeForRoom(designs[0]).joints;
    expect(Math.sign(left.x)).toBe(Math.sign(hipLeft.position.x));
    expect(Math.sign(right.x)).toBe(Math.sign(hipRight.position.x));
    expect(left.z).toBeGreaterThan(0);
    const turned = footAt({ x: 0, z: 0 }, Math.PI / 2, 'left');
    expect(turned.x).toBeCloseTo(left.z);
    expect(turned.z).toBeCloseTo(-left.x);
  });
});
