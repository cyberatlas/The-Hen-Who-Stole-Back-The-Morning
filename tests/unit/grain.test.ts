import { BoxGeometry, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { cutBlock, layGrain } from '../../src/rooms/craft';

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

describe('blocks cut by hand', () => {
  const sizes: [number, number, number][] = [[0.53, 0.13, 8], [3, 0.06, 0.6], [0.05, 0.87, 0.06], [3.4, 6.6, 3]];
  it('have no holes, and every side faces out', () => {
    for (const size of sizes) {
      const shape = cutBlock(...size);
      const [points, normals, index] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getIndex()!];
      const at = (i: number) => new Vector3().fromBufferAttribute(points, index.getX(i));
      const key = (point: Vector3) => point.toArray().map((n) => n.toFixed(5)).join();
      const edges = new Map<string, number>();
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        const out = b.clone().sub(a).cross(c.clone().sub(a));
        expect(out.dot(new Vector3().fromBufferAttribute(normals, index.getX(i)))).toBeGreaterThan(0);
        for (const [from, to] of [[a, b], [b, c], [c, a]]) edges.set(`${key(from)} ${key(to)}`, 1);
      }
      // Every edge is shared with a neighbour that runs the other way.
      for (const edge of edges.keys()) expect(edges.has(edge.split(' ').reverse().join(' '))).toBe(true);
    }
  });
  it('are a little uneven, but never far off their size', () => {
    for (const size of sizes) {
      const plain = new BoxGeometry(...size).getAttribute('position');
      const points = cutBlock(...size).getAttribute('position');
      let moved = 0;
      for (let i = 0; i < 24; i++) {
        const off = new Vector3().fromBufferAttribute(points, i).sub(new Vector3().fromBufferAttribute(plain, i));
        moved += off.length();
        expect(Math.max(...off.toArray().map(Math.abs))).toBeLessThan(0.075);
      }
      expect(moved).toBeGreaterThan(0);
    }
  });
  it('leave room between floorboards', () => {
    const wide = 0.53;
    for (let i = 0; i < 50; i++) {
      const points = cutBlock(wide, 0.13, 8).getAttribute('position');
      for (let n = 0; n < points.count; n++) expect(Math.abs(points.getX(n))).toBeLessThan(wide / 2 + 0.02);
    }
  });
  it('carry the paper round their edges', () => {
    const shape = cutBlock(1, 0.2, 3);
    layGrain(shape, [1, 0.2, 3]);
    const uv = shape.getAttribute('uv');
    const sheet = new Set(Array.from({ length: 24 }, (_, i) => `${uv.getX(i)} ${uv.getY(i)}`));
    for (let i = 24; i < uv.count; i++) expect(sheet.has(`${uv.getX(i)} ${uv.getY(i)}`)).toBe(true);
  });
});
