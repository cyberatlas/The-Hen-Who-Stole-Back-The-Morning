import * as THREE from 'three/webgpu';
import { palette } from '../../light/palette';
import { buildAuntie, poseAuntie } from '../../puppet/aunties';
import { felt, Form, paper, seeded, solid, wire, type Slice } from '../../puppet/craft';
import { buildReginald, ROOSTER_HEIGHT } from '../../puppet/reginald';
import { reginaldPose, setPose } from '../../puppet/reginaldPoses';
import { buildSoot, wear } from '../../puppet/soot';
import type { GuestName } from './layout';

export interface Mood {
  pose: number;
  walking: boolean;
  talking: boolean;
  /** Turn of the head, in radians. */
  look: number;
  /** And how far it is tipped back, to watch something overhead. */
  up: number;
}

/** Someone who can climb a hill. The group stands on the snow and faces +z. */
export interface Figure {
  group: THREE.Group;
  /** How high its candle is held, and how far in front. */
  hold: [height: number, out: number];
  strike(mood: Mood): void;
}

/** The game's own puppets where there are some, and plain felt shapes for the others. */
export function buildFigure(name: GuestName, tall: number): Figure {
  switch (name) {
    case 'dot': case 'fern': case 'pearl': return auntie(name, tall);
    case 'soot': return soot(tall);
    case 'reginald': return reginald(tall);
    default: return plain(name, tall);
  }
}

function auntie(name: 'dot' | 'fern' | 'pearl', tall: number): Figure {
  const made = buildAuntie(name, tall, 0.05);
  // Her toes are bent round a pole that isn't here.
  made.root.children.slice(1).forEach((toe) => (toe.visible = false));
  return {
    group: made.root,
    hold: [0.55 * tall, 0.55 * tall],
    strike: ({ pose, talking, look, up, walking }) => poseAuntie(made, name, pose, { look, tip: walking ? 0.1 : -up, tilt: 0, talking, shaken: null, braced: false }),
  };
}

function soot(tall: number): Figure {
  const cat = buildSoot();
  cat.root.scale.setScalar(tall);
  const group = new THREE.Group().add(cat.root);
  let walked = false;
  return {
    group,
    hold: [0.5 * tall, 0.55 * tall],
    strike: ({ pose, walking, talking, look, up }) => {
      if (walking !== walked) wear(cat, walking ? 'walking' : 'sitting');
      walked = walking;
      cat.legs.forEach((leg, i) => (leg.rotation.x = -Math.sin(pose * 1.1 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5));
      cat.head.rotation.set(0.05 - up, look, pose % 2 ? 0.01 : -0.01);
      cat.jaw.rotation.x = talking && pose % 4 < 2 ? 0.32 : 0;
      for (const lid of cat.lids) lid.visible = pose % 53 < 2;
    },
  };
}

function reginald(tall: number): Figure {
  const rooster = buildReginald();
  rooster.root.scale.setScalar(tall / ROOSTER_HEIGHT);
  rooster.root.traverse((object) => (object.castShadow = false));
  const group = new THREE.Group().add(rooster.root);
  return {
    group,
    hold: [0.5 * tall, 0.36 * tall],
    strike: ({ pose, talking, look, up }) => setPose(rooster, { ...reginaldPose(null, pose, false, talking), look: look * 0.8, head: 0.12 - up }, pose),
  };
}

interface Plain {
  color: number;
  /** From the ground up, in units of a figure 1 tall: how wide and how deep at each height. */
  body: [height: number, wide: number, deep: number][];
  head: { at: [number, number]; size: number; snout: number };
  dark: number;
  ears?: 'round' | 'tufts';
  tail?: 'ringed' | 'bare' | 'long';
}

const plains: Record<'june' | 'pockets' | 'brant' | 'owl' | 'tallow', Plain> = {
  june: { color: 0xb9b3c4, dark: 0x4a4354, body: [[0, 0.24, 0.24], [0.3, 0.27, 0.26], [0.6, 0.17, 0.17]], head: { at: [0.76, 0.08], size: 0.17, snout: 0.24 }, ears: 'round', tail: 'bare' },
  pockets: { color: 0x7d7a92, dark: 0x2c2a3c, body: [[0, 0.26, 0.26], [0.3, 0.29, 0.27], [0.62, 0.18, 0.18]], head: { at: [0.79, 0.05], size: 0.2, snout: 0.14 }, ears: 'round', tail: 'ringed' },
  brant: { color: 0xc3c4d4, dark: 0x3a3c5a, body: [[0, 0.2, 0.26], [0.2, 0.25, 0.32], [0.42, 0.13, 0.16], [0.6, 0.06, 0.07], [0.86, 0.055, 0.06]], head: { at: [0.92, 0.04], size: 0.085, snout: 0.16 } },
  owl: { color: 0x8d7f92, dark: 0x4d4257, body: [[0, 0.22, 0.2], [0.3, 0.29, 0.26], [0.62, 0.25, 0.22]], head: { at: [0.78, 0.02], size: 0.24, snout: 0.07 }, ears: 'tufts' },
  tallow: { color: 0xa69aa6, dark: 0x4b3b40, body: [[0, 0.24, 0.24], [0.25, 0.2, 0.2], [0.55, 0.13, 0.13], [0.72, 0.11, 0.11]], head: { at: [0.84, 0.04], size: 0.13, snout: 0.15 }, ears: 'round', tail: 'long' },
};

function plain(name: keyof typeof plains, tall: number): Figure {
  const { color, body, head: { at, size, snout }, dark, ears, tail } = plains[name];
  const rand = seeded(name.length * 97 + 5);
  const group = new THREE.Group();
  const all = new THREE.Group();
  all.scale.setScalar(tall);
  group.add(all);
  const [skin, ink] = [felt(color), felt(dark)];
  const slices: Slice[] = body.map(([y, w, h]) => ({ y, z: 0, w, h }));
  all.add(new Form(slices, 9).mesh(skin, rand, { segments: 14, sides: 18, wobble: 0.006 }));

  const head = new THREE.Group();
  head.rotation.order = 'YXZ';
  head.position.set(0, at[0], at[1]);
  all.add(head);
  const ball = (radius: number, material: THREE.Material, x: number, y: number, z: number, [sx, sy, sz] = [1, 1, 1]) => {
    const mesh = solid(new THREE.SphereGeometry(radius, 16, 12), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    head.add(mesh);
    return mesh;
  };
  ball(size, skin, 0, 0, 0, [1.05, 0.95, 1]);
  const nose = solid(new THREE.ConeGeometry(size * 0.5, snout, 10).rotateX(Math.PI / 2), name === 'brant' || name === 'owl' ? ink : skin);
  nose.position.set(0, -size * 0.2, size * 0.75 + snout * 0.35);
  head.add(nose);
  if (name === 'pockets') ball(size * 0.92, ink, 0, size * 0.1, size * 0.16, [1.08, 0.34, 1]);
  const [white, black] = [paper(0xe4e0ec), paper(0x14111a)];
  for (const side of [-1, 1]) {
    const wide = name === 'owl' ? 0.4 : 0.22;
    ball(size * wide, white, side * size * 0.42, size * 0.14, size * 0.82, [1, 1, 0.4]);
    ball(size * wide * 0.55, black, side * size * 0.42, size * 0.14, size * (0.86 + wide * 0.32), [1, 1, 0.5]);
    if (ears === 'round') ball(size * 0.36, ink, side * size * 0.72, size * 0.78, -size * 0.1, [1, 1, 0.4]);
    if (ears === 'tufts') {
      const tuft = solid(new THREE.ConeGeometry(size * 0.2, size * 0.6, 6), ink);
      tuft.position.set(side * size * 0.6, size * 0.95, 0);
      tuft.rotation.z = -side * 0.35;
      head.add(tuft);
    }
  }
  if (tail) {
    const points = [[0, 0.08, -0.2], [0.2, 0.06, -0.38], [0.42, 0.08, -0.36], [0.55, 0.16, -0.22], [0.58, 0.28, -0.12]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const thick = tail === 'bare' ? 0.022 : tail === 'ringed' ? 0.085 : 0.055;
    points.slice(1).forEach((point, i) => all.add(wire(points[i], point, thick, tail === 'bare' ? felt(0x9a7f8c) : tail === 'ringed' && i % 2 ? ink : skin)));
  }
  if (name === 'tallow') all.add(waxCoat());
  if (name === 'brant') {
    // A paper sash, in case anyone should wonder who is in charge.
    const sash = solid(new THREE.TorusGeometry(0.235, 0.022, 6, 28), felt(palette.farRed));
    sash.scale.set(1, 1.25, 1);
    sash.position.y = 0.22;
    sash.rotation.set(Math.PI / 2, 0.55, 0);
    all.add(sash);
  }
  all.traverse((object) => (object.castShadow = false));
  return {
    group,
    hold: [0.5 * tall, 0.42 * tall],
    strike: ({ pose, talking, look, up }) => {
      const touch = seeded((pose % 100_000) * 7919 + name.length);
      for (let i = 0; i < 3; i++) touch();
      const near = (amount: number) => (touch() - 0.5) * 2 * amount;
      all.rotation.set(near(0.008), 0, near(0.01));
      head.rotation.set(0.1 - up + (talking && pose % 4 < 2 ? -0.12 : 0) + near(0.012), look + near(0.012), near(0.02));
    },
  };
}

/** Tallow's coat: candle wax that ran down him and set. */
function waxCoat(): THREE.Group {
  const wax = new THREE.MeshStandardMaterial({ color: palette.candleWax, roughness: 0.45 });
  const coat = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.26, 0.6, 16, 1, true), wax);
  wax.side = THREE.DoubleSide;
  cone.position.y = 0.36;
  coat.add(cone);
  const rand = seeded(29);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const long = 0.1 + rand() * 0.16;
    const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.026 + rand() * 0.012, long, 3, 8), wax);
    const high = 0.1 + rand() * 0.34;
    const out = 0.265 - high * 0.19;
    drip.position.set(Math.sin(angle) * out, high, Math.cos(angle) * out);
    coat.add(drip);
  }
  return coat;
}
