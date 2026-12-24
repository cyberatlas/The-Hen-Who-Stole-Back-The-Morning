import * as THREE from 'three/webgpu';
import { palette } from '../light/palette';
import { cutout, felt, paper, solid, wire } from './craft';

/** Wick, about as long as Maude's beak is wide, enlarged until an iPad can see him. He faces +z. */
export interface Moth {
  root: THREE.Group;
  /** Left and right, hinged along his back. Flat at 0, up at a quarter turn. */
  wings: [THREE.Group, THREE.Group];
  head: THREE.Group;
}

/** Half of him, seen from above: [out, forward]. Nibbled along the edge, as he nibbles everything. */
const FORE: [number, number][] = [[0, -0.01], [0.05, 0.085], [0.15, 0.125], [0.172, 0.08], [0.15, 0.055], [0.155, 0.02], [0.09, -0.02], [0, -0.035]];
const HIND: [number, number][] = [[0, -0.01], [0.09, -0.01], [0.115, -0.055], [0.085, -0.075], [0.075, -0.115], [0.03, -0.1], [0, -0.05]];

/** A moth of folded paper with a woolly felt body. */
export function buildWick(): Moth {
  const root = new THREE.Group();
  const pale = paper(palette.farWall);
  const under = paper(palette.farRoof);
  const spot = paper(palette.nightHaze);
  const wool = felt(palette.tagPaper);
  // Thin paper lets some light through, so he never turns into a dark speck against the night.
  for (const [material, share] of [[pale, 0.3], [under, 0.25], [wool, 0.22]] as const) material.emissive.set(material.color).multiplyScalar(share);

  const body = solid(new THREE.CapsuleGeometry(0.026, 0.085, 4, 10).rotateX(Math.PI / 2), wool);
  body.position.z = -0.02;
  const ruff = solid(new THREE.IcosahedronGeometry(0.038, 1), wool);
  ruff.position.z = 0.032;
  root.add(body, ruff);

  const wing = (side: 1 | -1): THREE.Group => {
    const hinge = new THREE.Group();
    const cut = (points: [number, number][], material: THREE.Material, height: number) => {
      // `cutout` stands its pieces up in the side view, so they are laid flat here.
      const piece = cutout(points.map(([x, y]) => [y, x * side]), 0.006, material);
      piece.rotation.z = -Math.PI / 2;
      piece.position.y = height;
      hinge.add(piece);
    };
    cut(HIND, under, -0.004);
    cut(FORE, pale, 0.004);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), spot);
    eye.position.set(side * 0.108, 0.004, 0.06);
    hinge.add(eye);
    hinge.position.set(side * 0.014, 0.014, 0);
    root.add(hinge);
    return hinge;
  };
  const wings: Moth['wings'] = [wing(-1), wing(1)];

  const head = new THREE.Group();
  head.position.z = 0.07;
  head.add(solid(new THREE.SphereGeometry(0.03, 14, 10), wool));
  const black = new THREE.MeshStandardMaterial({ color: palette.darkWindow, roughness: 0.25 });
  const glint = new THREE.MeshBasicMaterial({ color: palette.farSnow });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), black);
    eye.position.set(side * 0.018, 0.008, 0.018);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), glint);
    shine.position.set(side * 0.021, 0.016, 0.032);
    const feeler = wire(new THREE.Vector3(side * 0.01, 0.024, 0.008), new THREE.Vector3(side * 0.05, 0.075, 0.035), 0.004, under);
    head.add(eye, shine, feeler);
  }
  root.add(head);
  root.traverse((object) => {
    object.castShadow = false;
  });
  return { root, wings, head };
}
