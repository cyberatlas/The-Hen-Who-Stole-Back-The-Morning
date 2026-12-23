import { describe, expect, it } from 'vitest';
import { framingDistance } from '../../src/core/camera';
import { frameSeconds, MAX_FRAME_SECONDS } from '../../src/core/loop';
import { readParams } from '../../src/core/params';
import { flicker } from '../../src/light/flicker';

describe('frame time', () => {
  it('is the gap between frames, in seconds', () => {
    expect(frameSeconds(1016, 1000)).toBeCloseTo(0.016);
  });
  it('never jumps far or runs backwards', () => {
    expect(frameSeconds(60_000, 0)).toBe(MAX_FRAME_SECONDS);
    expect(frameSeconds(0, 5)).toBe(0);
  });
});

describe('address options', () => {
  it('are off unless set to 1', () => {
    expect(readParams('')).toEqual({ test: false, debug: false, webgl: false });
    expect(readParams('?test=1&debug=0&webgl=1')).toEqual({ test: true, debug: false, webgl: true });
  });
});

describe('camera framing', () => {
  it('stands farther back when the screen is upright', () => {
    const landscape = framingDistance({ halfWidth: 6, halfHeight: 4, fov: 30, aspect: 1.44 });
    const portrait = framingDistance({ halfWidth: 6, halfHeight: 4, fov: 30, aspect: 0.7 });
    expect(portrait).toBeGreaterThan(landscape);
  });
});

describe('lamp flicker', () => {
  it('stays close to the resting brightness', () => {
    for (let t = 0; t < 60; t += 0.05) {
      expect(flicker(t)).toBeGreaterThan(0.9);
      expect(flicker(t)).toBeLessThan(1.1);
    }
  });
});
