import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { designs, henColors } from '../../src/puppet/designs';
import { buildMaude, jointNames } from '../../src/puppet/maude';

describe.each(designs)('$name', (design) => {
  const { root, joints } = buildMaude(design);
  root.updateMatrixWorld(true);

  it('has every joint, attached to her', () => {
    for (const name of jointNames) {
      expect(joints[name]?.name).toBe(name);
      let top: THREE.Object3D = joints[name];
      while (top.parent) top = top.parent;
      expect(top).toBe(root);
    }
  });

  it('stands with both feet on the ground', () => {
    for (const foot of [joints.footRight, joints.footLeft]) {
      const lowest = new THREE.Box3().setFromObject(foot, true).min.y;
      expect(Math.abs(lowest)).toBeLessThan(0.02);
    }
    expect(new THREE.Box3().setFromObject(root).min.y).toBeGreaterThan(-0.02);
  });

  it('has no broken pieces', () => {
    root.traverse((piece) => {
      if (!(piece instanceof THREE.Mesh)) return;
      expect(Array.from(piece.geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);
      if (piece instanceof THREE.InstancedMesh) expect(Array.from(piece.instanceMatrix.array).every(Number.isFinite)).toBe(true);
    });
  });

  it('holds her beak ahead of her, where a lantern can hang', () => {
    const tip = joints.beakTip.getWorldPosition(new THREE.Vector3());
    const body = design.body[design.body.length - 1];
    expect(tip.x).toBeCloseTo(0);
    expect(tip.z).toBeGreaterThan(body.z);
  });
});

it('has nothing gold on her', () => {
  for (const [part, hex] of Object.entries(henColors)) {
    const { h, s } = new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
    const gold = h * 360 > 34 && h * 360 < 62 && s > 0.35;
    expect(gold, part).toBe(false);
  }
});
