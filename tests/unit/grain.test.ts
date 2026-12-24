import { BoxGeometry } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { layGrain } from '../../src/rooms/craft';

/** How many units one sheet of grain covers along x or z on the top of a box. */
function sheets(size: [number, number, number]): { x: number; z: number; fibres: 'x' | 'z' } {
  const shape = new BoxGeometry(...size);
  layGrain(shape, size);
  const [points, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')];
  const [a, alongX, alongZ] = [8, 9, 10];
  const across = (to: number) => Math.hypot(uv.getX(to) - uv.getX(a), uv.getY(to) - uv.getY(a));
  return {
    x: Math.abs(points.getX(alongX) - points.getX(a)) / across(alongX),
    z: Math.abs(points.getZ(alongZ) - points.getZ(a)) / across(alongZ),
    // The grain's fibres lie along u.
    fibres: Math.abs(uv.getX(alongX) - uv.getX(a)) > 0 ? 'x' : 'z',
  };
}

describe('paper grain on boxes', () => {
  it('is one size on a floorboard and on a scrap', () => {
    const [board, scrap] = [sheets([0.53, 0.13, 8]), sheets([0.1, 0.05, 0.3])];
    expect(board.z).toBeCloseTo(scrap.z);
    expect(board.x).toBeCloseTo(scrap.x);
    expect(board.z / board.x).toBeLessThan(5);
  });
  it('runs along the longer way', () => {
    expect(sheets([0.53, 0.13, 8]).fibres).toBe('z');
    expect(sheets([3, 0.06, 0.6]).fibres).toBe('x');
  });
  it('can be laid again after a board is stretched', () => {
    const shape = new BoxGeometry(1, 1, 1);
    layGrain(shape, [1, 1, 1], 0.4);
    layGrain(shape, [0.5, 0.1, 3]);
    const fresh = new BoxGeometry(1, 1, 1);
    layGrain(fresh, [0.5, 0.1, 3]);
    expect([...shape.getAttribute('uv').array]).toEqual([...fresh.getAttribute('uv').array]);
  });
});
