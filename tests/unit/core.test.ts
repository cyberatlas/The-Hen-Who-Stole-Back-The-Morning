import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { frameCorners, framingDistance } from '../../src/core/camera';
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
    expect(readParams('')).toEqual({ test: false, opening: true, debug: false, webgl: false, compare: false, field: false, home: false, eggs: false, preview: false });
    expect(readParams('?test=1&debug=0&webgl=1')).toEqual({ test: true, opening: false, debug: false, webgl: true, compare: false, field: false, home: false, eggs: false, preview: false });
    expect(readParams('?field=1')).toMatchObject({ field: true, home: false, eggs: false, opening: false });
  });
});

describe('the movement switch', () => {
  it('shows in previews and not on the public page', () => {
    expect(readParams('', '/The-Hen-Who-Stole-Back-The-Morning/pr-preview/pr-6/').compare).toBe(true);
    expect(readParams('', '/The-Hen-Who-Stole-Back-The-Morning/').compare).toBe(false);
  });
});

describe('camera framing', () => {
  it('stands farther back when the screen is upright', () => {
    const landscape = framingDistance({ halfWidth: 6, halfHeight: 4, fov: 30, aspect: 1.44 });
    const portrait = framingDistance({ halfWidth: 6, halfHeight: 4, fov: 30, aspect: 0.7 });
    expect(portrait).toBeGreaterThan(landscape);
  });

  const view = new Vector3(0.62, 0.72, 1).normalize();
  const corners = [new Vector3(4, 0, 4), new Vector3(4, 2.5, -4), new Vector3(-4, 2.5, -4), new Vector3(-4, 2.5, 4), new Vector3(-4, 0, 4)];

  it.each([['landscape', 1180 / 820], ['portrait', 820 / 1180], ['a wide window', 2.4]])('keeps every corner inside the margin, %s', (_, aspect) => {
    const { target, distance } = frameCorners(corners, { view, fov: 30, aspect, margin: 0.06 });
    const camera = new PerspectiveCamera(30, aspect, 0.1, 100);
    camera.position.copy(view).multiplyScalar(distance).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const seen = corners.map((corner) => corner.clone().project(camera));
    const reach = Math.max(...seen.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));
    // Nothing crosses the margin, and the room still fills the screen up to it.
    expect(reach).toBeCloseTo(0.94, 3);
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
