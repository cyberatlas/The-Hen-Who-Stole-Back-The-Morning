import { describe, expect, it } from 'vitest';
import { blanket } from '../../src/rooms/yard/blanket';
import { footing, snowHeight, snowTop } from '../../src/rooms/yard/ground';
import { farm } from '../../src/rooms/yard/layout';

describe('snow lying on things', () => {
  const thick = 0.2;
  const shape = blanket([[-1, 1], [0, 2], [1, 1]], { depth: 2, thick });
  const points = shape.getAttribute('position');
  const normals = shape.getAttribute('normal');

  it('is heaped, not flat, and stays close to what it lies on', () => {
    const above: number[] = [];
    for (let i = 0; i < points.count; i++) {
      // How far it stands off the roof, at a right angle.
      above.push((points.getY(i) - (2 - Math.abs(points.getX(i)))) / Math.SQRT2);
    }
    expect(Math.max(...above)).toBeGreaterThan(thick);
    expect(Math.max(...above)).toBeLessThan(thick * 2);
    expect(Math.min(...above)).toBeGreaterThan(-thick * 2);
    expect(new Set(above.map((high) => high.toFixed(2))).size).toBeGreaterThan(15);
  });
  it('faces up, so it is not see-through from above', () => {
    let up = 0;
    for (let i = 0; i < normals.count; i++) {
      expect(Number.isFinite(normals.getY(i))).toBe(true);
      if (normals.getY(i) > 0) up += 1;
    }
    expect(up / normals.count).toBeGreaterThan(0.7);
  });
});

describe('the drifts', () => {
  it('stand against the gate and melt into the snow around them', () => {
    const [x, z] = [0.2, farm.fence.gate.from[1]];
    expect(snowTop(x, z) - snowHeight(x, z)).toBeGreaterThan(0.3);
    expect(snowTop(x, z + 1.5)).toBe(snowHeight(x, z + 1.5));
    for (let d = 0; d < 1.5; d += 0.05) expect(Math.abs(snowTop(x, z + d) - snowTop(x, z + d + 0.05))).toBeLessThan(0.08);
  });
  it('carry her feet, so she never wades through them', () => {
    for (const [x, z] of [[0.2, -16.6], [-3, -5], [4, -5.2]]) expect(footing({ x, z })).toBeCloseTo(snowTop(x, z) - 0.02);
  });
});
