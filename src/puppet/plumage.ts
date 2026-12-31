import * as THREE from 'three/webgpu';
import { cutout, featherGeometry, featherPaper, felt, pin, solid, wire, type Random } from './craft';

/** What the large birds share: paper feathers that open like a hand of cards, open wings, and flat round pieces. */

/** An open wing. Folded ones are a piece of their own, swapped in between poses. */
export interface OpenWing {
  shoulder: THREE.Group;
  hand: THREE.Group;
  /** Spreads the feathers like a hand of cards: 0 is a shut fan, 1 a full one. */
  spread(amount: number): void;
}

export const RIGHT = 1;
export const LEFT = -1;
export type Side = typeof RIGHT | typeof LEFT;

export function tint(from: number, to: number, amount: number, rand: Random): THREE.Color {
  const color = new THREE.Color(from).lerp(new THREE.Color(to), THREE.MathUtils.clamp(amount, 0, 1));
  return color.offsetHSL((rand() - 0.5) * 0.015, 0, (rand() - 0.5) * 0.05);
}

/** A feather with dark bars painted across it, for wings and tail. */
function barred(): THREE.BufferGeometry {
  const geometry = featherGeometry();
  const [at, color] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let i = 0; i < at.count; i++) {
    const s = at.getY(i);
    const dark = (s > 0.35 && s < 0.5) || (s > 0.65 && s < 0.78) || s > 0.96 ? 0.55 : 1;
    color.setXYZ(i, color.getX(i) * dark, color.getY(i) * dark, color.getZ(i) * dark);
  }
  return geometry;
}
const barredFeather = barred();
/** The Owl has several hundred of these, so each is cut a little simpler than Maude's. */
export const plainFeather = featherGeometry(undefined, 5);

export interface Quill {
  at: THREE.Vector3;
  length: number;
  width: number;
  /** Which way it points: 0 is down, positive is away from the body. */
  open: number;
  shut: number;
  color: THREE.Color;
}

/** Feathers pinned in a row, that open and close like a hand of cards. */
export function fan(quills: Quill[], side: Side, bars: boolean): { mesh: THREE.InstancedMesh; spread(amount: number): void } {
  const mesh = new THREE.InstancedMesh(bars ? barredFeather : plainFeather, featherPaper(), quills.length);
  mesh.castShadow = mesh.receiveShadow = true;
  // It moves within its own box, which is only measured once.
  mesh.frustumCulled = false;
  const one = new THREE.Object3D();
  quills.forEach(({ color }, i) => mesh.setColorAt(i, color));
  const spread = (amount: number) => {
    quills.forEach(({ at, length, width, open, shut }, i) => {
      one.position.copy(at);
      one.rotation.z = Math.PI + side * THREE.MathUtils.lerp(shut, open, amount);
      one.scale.set(width, length, width);
      one.updateMatrix();
      mesh.setMatrixAt(i, one.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  spread(1);
  return { mesh, spread };
}

/** What an open wing needs to know about the bird it belongs to. */
export interface Feathered {
  colors: { back: number; backDark: number; chest: number; wing: number };
  wing: { arm: number; hand: number; feather: number };
}

/**
 * Spread, the wing reaches out sideways with its feathers hanging towards the tail. Tip the
 * body forward and that is a bird in flight. Wire bones, paper feathers, two pins.
 */
export function openWing(side: Side, { colors, wing }: Feathered, rand: Random): OpenWing {
  const shoulder = new THREE.Group();
  const hand = new THREE.Group();
  shoulder.rotation.order = 'YZX';
  hand.position.x = wing.arm * side;
  shoulder.add(hand);
  const bone = felt(colors.back);
  const sleeve = (long: number, thick: number) => wire(new THREE.Vector3(), new THREE.Vector3(long * side, 0, 0), thick, bone);
  shoulder.add(sleeve(wing.arm, 0.075));
  hand.add(sleeve(wing.hand, 0.055));
  const joint = pin(0.045);
  joint.rotation.y = -Math.PI / 2;
  joint.position.z = 0.075;
  hand.add(joint);

  const fans: ((amount: number) => void)[] = [];
  const row = (parent: THREE.Object3D, count: number, make: (through: number, i: number) => Omit<Quill, 'color'>, from: number, to: number, bars: boolean) => {
    const quills = Array.from({ length: count }, (_, i): Quill => ({ ...make(i / (count - 1), i), color: tint(from, to, rand() * 0.5, rand) }));
    const { mesh, spread } = fan(quills, side, bars);
    parent.add(mesh);
    fans.push(spread);
  };
  const { arm, hand: reach, feather } = wing;
  row(shoulder, 7, (t, i) => ({
    at: new THREE.Vector3(side * arm * (0.02 + t * 0.95), 0, -0.02 + i * 0.004), length: feather * (0.86 + t * 0.06), width: 0.25, open: -0.06 + t * 0.2, shut: 0.7 + t * 0.4,
  }), colors.wing, colors.back, true);
  row(hand, 8, (t, i) => ({
    at: new THREE.Vector3(side * reach * (0.06 + t * 0.9), 0, 0.01 + i * 0.004), length: feather * (0.94 + Math.sin(t * 2.6) * 0.16), width: 0.22, open: 0.18 + t * 1.12, shut: 1.05 + t * 0.35,
  }), colors.wing, colors.back, true);
  // Short feathers over the bones, on both faces. The inside is pale: that is the side Maude sees.
  for (const [z, from, to] of [[0.075, colors.chest, colors.wing], [-0.085, colors.back, colors.backDark]]) {
    row(shoulder, 8, (t) => ({
      at: new THREE.Vector3(side * arm * (0.02 + t * 0.98), 0.075, z), length: feather * 0.45, width: 0.18, open: t * 0.16, shut: 0.6 + t * 0.4,
    }), from, to, false);
    row(hand, 7, (t) => ({
      at: new THREE.Vector3(side * reach * (0.02 + t * 0.95), 0.05, z), length: feather * 0.4, width: 0.16, open: 0.18 + t * 1.05, shut: 0.9 + t * 0.4,
    }), from, to, false);
  }
  return { shoulder, hand, spread: (amount) => fans.forEach((spread) => spread(amount)) };
}

/** A shape cut from card, facing +z. Points are [side, up]. */
export function plate(points: [number, number][], thickness: number, material: THREE.Material): THREE.Mesh {
  const mesh = cutout(points, thickness, material);
  mesh.geometry.rotateY(Math.PI / 2);
  return mesh;
}

export function disc(radius: number, thickness: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 32);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, material);
}

/** The upper part of a circle, cut straight across. */
export function lid(radius: number, cover: number, color: number): THREE.Mesh {
  const start = Math.asin(1 - 2 * cover);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, start, Math.PI - start, false);
  shape.closePath();
  return solid(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false, curveSegments: 20 }), felt(color));
}

/** Makes a whole puppet paler or darker. Its materials must be its own (see `ownGrain`). */
export class Paleness {
  private amount = 1;
  /** Its materials, and their true colours. */
  private readonly colors = new Map<THREE.MeshStandardMaterial, THREE.Color>();

  constructor(root: THREE.Object3D) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.MeshStandardMaterial;
      if (!this.colors.has(material)) this.colors.set(material, material.color.clone());
    });
  }

  get value(): number {
    return this.amount;
  }

  set value(amount: number) {
    if (amount === this.amount) return;
    this.amount = amount;
    for (const [material, color] of this.colors) material.color.copy(color).multiplyScalar(amount);
  }
}
