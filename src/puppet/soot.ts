import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cutout, felt, foldedCard, Form, paper, pin, seeded, shingle, solid, wire, type Random } from './craft';

/** Soot's colours. A black cat would vanish at night, so he is the grey of cold ash, with a pale bib. */
export const catColors = {
  ash: 0x767089,
  ashDark: 0x454157,
  bib: 0xb7b1c6,
  nose: 0x8d5a64,
  ear: 0x7d5a68,
  eye: 0xa9c9ae,
  pupil: 0x14111a,
  whisker: 0xcdc8d8,
} as const;

/** He is three puppets with one head: replacing the whole body between poses is how stop motion does a cat. */
export const catBodies = ['sitting', 'walking', 'loaf'] as const;
export type CatBody = (typeof catBodies)[number];

export interface Cat {
  root: THREE.Group;
  bodies: Record<CatBody, { group: THREE.Group; neck: THREE.Object3D; tail: THREE.Object3D }>;
  head: THREE.Group;
  jaw: THREE.Object3D;
  ears: [right: THREE.Object3D, left: THREE.Object3D];
  /** Closed eye cards. Showing them is a blink. */
  lids: THREE.Object3D[];
  /** Two pairs, front then back, right then left. */
  legs: THREE.Object3D[];
}

const RIGHT = 1;
const LEFT = -1;

/** Glues pieces of one colour into one, to spare the iPad. */
function glued(pieces: THREE.Mesh[], color: number): THREE.Mesh {
  const shapes = pieces.map((piece) => {
    piece.updateMatrix();
    return piece.geometry.applyMatrix4(piece.matrix);
  });
  return solid(mergeGeometries(shapes), felt(color));
}

/** A tail of short stiff pieces pinned end to end. */
function tail(points: [number, number, number][], thick = 0.05): THREE.Group {
  const card = felt(catColors.ash);
  const rings: [THREE.Mesh[], THREE.Mesh[]] = [[], []];
  const spots = points.map((point) => new THREE.Vector3(...point));
  for (let i = 1; i < spots.length; i++) {
    rings[i % 2].push(wire(spots[i - 1], spots[i], thick * (1 - (i / spots.length) * 0.35), card));
  }
  return new THREE.Group().add(glued(rings[1], catColors.ash), glued(rings[0], catColors.ashDark));
}

/** Fluff cut from paper: his bib, and the ruff under it. */
function bib(form: Form, along: [number, number], width: number, rand: Random): THREE.InstancedMesh {
  return shingle(form, {
    length: 0.15, width: 0.07, along, around: [Math.PI - width, Math.PI + width], lift: 0.14,
    color: (_t, _a, r) => new THREE.Color(catColors.bib).offsetHSL(0, 0, (r() - 0.7) * 0.12),
  }, rand);
}

/** Darker stripes over his back, glued on. */
function stripes(form: Form, along: [number, number], count: number, rand: Random): THREE.Mesh {
  const strips: THREE.Mesh[] = [];
  const dark = felt(catColors.ashDark);
  for (let i = 0; i < count; i++) {
    const t = along[0] + ((along[1] - along[0]) * i) / (count - 1);
    const reach = 0.95 + rand() * 0.35;
    for (let j = 0; j < 6; j++) {
      const at = (step: number) => {
        const { position, normal } = form.surface(t, (step / 6 - 0.5) * 2 * reach);
        return position.addScaledVector(normal, 0.004);
      };
      strips.push(wire(at(j), at(j + 1), 0.016 * (1 - Math.abs(j - 2.5) * 0.16), dark));
    }
  }
  return glued(strips, catColors.ashDark);
}

function paw(x: number, z: number, size = 1): THREE.Mesh {
  const mesh = solid(new THREE.SphereGeometry(0.065 * size, 14, 10), felt(catColors.bib));
  mesh.scale.set(1, 0.7, 1.35);
  mesh.position.set(x, 0.042 * size, z);
  return mesh;
}

function sitting(rand: Random): Cat['bodies']['sitting'] {
  const group = new THREE.Group();
  const form = new Form([
    { z: -0.13, y: -0.02, w: 0.26, h: 0.29 },
    { z: -0.11, y: 0.17, w: 0.27, h: 0.29 },
    { z: -0.03, y: 0.4, w: 0.205, h: 0.22 },
    { z: 0.04, y: 0.6, w: 0.15, h: 0.155 },
    { z: 0.07, y: 0.74, w: 0.11, h: 0.115 },
  ], 7);
  group.add(form.mesh(felt(catColors.ash), rand, { wobble: 0.007 }), stripes(form, [0.3, 0.8], 4, rand), bib(form, [0.5, 0.94], 0.85, rand));
  for (const side of [RIGHT, LEFT]) {
    const haunch = solid(new THREE.SphereGeometry(0.17, 20, 14), felt(catColors.ash));
    haunch.scale.set(0.55, 1, 1.15);
    haunch.position.set(side * 0.2, 0.17, 0.0);
    group.add(haunch, paw(side * 0.2, 0.19, 0.9));
    group.add(wire(new THREE.Vector3(side * 0.085, 0.4, 0.12), new THREE.Vector3(side * 0.075, 0.07, 0.2), 0.052, felt(catColors.ash)));
    group.add(paw(side * 0.078, 0.235));
    const joint = pin(0.022);
    joint.position.set(side * 0.295, 0.2, 0.0);
    group.add(joint);
  }
  const back = tail([[0, 0, 0], [-0.16, -0.01, 0.02], [-0.3, -0.015, 0.14], [-0.33, -0.02, 0.31], [-0.22, -0.02, 0.42], [-0.08, -0.01, 0.45]]);
  back.position.set(0, 0.06, -0.33);
  group.add(back);
  const neck = new THREE.Group();
  neck.position.set(0, 0.8, 0.1);
  group.add(neck);
  return { group, neck, tail: back };
}

function walking(rand: Random, legs: THREE.Object3D[]): Cat['bodies']['walking'] {
  const group = new THREE.Group();
  const form = new Form([
    { z: -0.42, y: 0.42, w: 0.1, h: 0.12 },
    { z: -0.24, y: 0.41, w: 0.165, h: 0.19 },
    { z: 0.04, y: 0.42, w: 0.17, h: 0.18 },
    { z: 0.27, y: 0.47, w: 0.14, h: 0.16 },
    { z: 0.4, y: 0.57, w: 0.09, h: 0.11 },
  ], 6);
  group.add(form.mesh(felt(catColors.ash), rand, { wobble: 0.006 }), stripes(form, [0.2, 0.75], 5, rand), bib(form, [0.72, 0.95], 0.9, rand));
  for (const z of [0.25, -0.27]) {
    for (const side of [RIGHT, LEFT]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, 0.38, z);
      hip.add(wire(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.32, z > 0 ? 0 : 0.02), 0.05, felt(catColors.ash)));
      const foot = paw(0, 0.035, 0.85);
      foot.position.y -= 0.375;
      const head = pin(0.022);
      head.position.x = side * 0.05;
      hip.add(foot, head);
      group.add(hip);
      legs.push(hip);
    }
  }
  const back = tail([[0, 0, 0], [0, 0.13, -0.11], [0, 0.3, -0.14], [0, 0.45, -0.08], [0, 0.52, 0.03]], 0.044);
  back.position.set(0, 0.46, -0.42);
  group.add(back);
  const neck = new THREE.Group();
  neck.position.set(0, 0.7, 0.44);
  group.add(neck);
  return { group, neck, tail: back };
}

function loaf(rand: Random): Cat['bodies']['loaf'] {
  const group = new THREE.Group();
  const form = new Form([
    { z: -0.36, y: 0.12, w: 0.17, h: 0.13 },
    { z: -0.18, y: 0.17, w: 0.245, h: 0.19 },
    { z: 0.08, y: 0.18, w: 0.235, h: 0.19 },
    { z: 0.27, y: 0.2, w: 0.17, h: 0.17 },
    { z: 0.36, y: 0.25, w: 0.1, h: 0.12 },
  ], 7);
  group.add(form.mesh(felt(catColors.ash), rand, { wobble: 0.007 }), stripes(form, [0.2, 0.72], 5, rand), bib(form, [0.84, 0.97], 0.6, rand));
  // The paws are folded away under his chest. Only the fronts show.
  group.add(paw(0.075, 0.33, 0.8), paw(-0.075, 0.33, 0.8));
  const back = tail([[0, 0, 0], [0.16, -0.01, -0.02], [0.26, -0.01, 0.1], [0.29, -0.01, 0.26], [0.26, -0.01, 0.42]]);
  back.position.set(0, 0.06, -0.36);
  group.add(back);
  const neck = new THREE.Group();
  neck.position.set(0, 0.4, 0.36);
  group.add(neck);
  return { group, neck, tail: back };
}

function buildHead(rand: Random): Pick<Cat, 'head' | 'jaw' | 'ears' | 'lids'> {
  const head = new THREE.Group();
  head.rotation.order = 'YXZ';
  const ash = felt(catColors.ash);
  const skull = new Form([
    { z: -0.16, y: 0.01, w: 0.11, h: 0.1 },
    { z: -0.05, y: 0.015, w: 0.185, h: 0.155 },
    { z: 0.06, y: 0, w: 0.18, h: 0.145 },
    { z: 0.15, y: -0.02, w: 0.1, h: 0.09 },
  ], 4);
  head.add(skull.mesh(ash, rand, { wobble: 0.004 }));
  // Cheeks like an old tom's.
  for (const side of [RIGHT, LEFT]) {
    const cheek = shingle(skull, {
      length: 0.12, width: 0.06, along: [0.3, 0.6], around: side > 0 ? [Math.PI * 0.5, Math.PI * 0.8] : [Math.PI * 1.2, Math.PI * 1.5], lift: 0.25,
      color: (_t, _a, r) => new THREE.Color(catColors.ash).lerp(new THREE.Color(catColors.bib), 0.2 + r() * 0.35),
    }, rand);
    head.add(cheek);
  }
  // Three dark bars on his forehead.
  for (const x of [-0.055, 0, 0.055]) {
    head.add(wire(new THREE.Vector3(x, 0.142, 0.075), new THREE.Vector3(x * 0.8, 0.165, -0.03), 0.013, felt(catColors.ashDark)));
  }

  const lids: THREE.Object3D[] = [];
  const ears: THREE.Object3D[] = [];
  for (const side of [RIGHT, LEFT]) {
    const muzzle = solid(new THREE.SphereGeometry(0.058, 16, 12), felt(catColors.bib));
    muzzle.scale.set(1.05, 0.82, 0.9);
    muzzle.position.set(side * 0.04, -0.055, 0.17);
    head.add(muzzle);
    for (const [lift, out] of [[0.02, 0.2], [-0.01, 0.21], [-0.045, 0.19]]) {
      head.add(wire(new THREE.Vector3(side * 0.07, -0.05 + lift * 0.4, 0.19), new THREE.Vector3(side * (0.07 + out), -0.05 + lift * 1.8, 0.15), 0.0035, paper(catColors.whisker)));
    }

    // Eyes are flat cards that catch what light there is, so he can be seen before he is seen.
    const socket = new THREE.Group();
    socket.position.set(side * 0.082, 0.035, 0.145);
    socket.rotation.set(-0.12, side * 0.42, 0);
    head.add(socket);
    const round = (radius: number, color: number, z: number, narrow = 1) => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 22), new THREE.MeshBasicMaterial({ color }));
      mesh.scale.x = narrow;
      mesh.position.z = z;
      return mesh;
    };
    socket.add(round(0.052, catColors.pupil, 0), round(0.046, catColors.eye, 0.003), round(0.034, catColors.pupil, 0.006, 0.42));
    // A lid cut straight across is as wide awake as he gets. The other card is the whole eye, shut.
    const cut = (from: number, to: number) => {
      const shape = new THREE.Shape().absarc(0, 0, 0.058, from, to, false);
      const card = solid(new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false, curveSegments: 20 }), ash);
      card.position.z = 0.008;
      socket.add(card);
      return card;
    };
    cut(0.12, Math.PI - 0.12);
    const shut = cut(0, Math.PI * 2);
    shut.visible = false;
    const lash = wire(new THREE.Vector3(-0.04, -0.012, 0.01), new THREE.Vector3(0.04, -0.012, 0.01), 0.005, paper(catColors.pupil));
    shut.add(lash);
    lids.push(shut);

    const ear = new THREE.Group();
    ear.position.set(side * 0.105, 0.105, -0.03);
    ear.rotation.order = 'YXZ';
    // Something took a bite out of the left one, long ago.
    const outline: [number, number][] = side > 0
      ? [[-0.08, -0.02], [0.02, 0.17], [0.08, -0.02]]
      : [[-0.08, -0.02], [-0.03, 0.08], [0.005, 0.075], [0.02, 0.15], [0.08, -0.02]];
    const outer = cutout(outline, 0.026, foldedCard(catColors.ash), false);
    const inner = cutout([[-0.045, 0], [0.015, 0.1], [0.05, 0]], 0.01, paper(catColors.ear), false);
    for (const piece of [outer, inner]) piece.rotation.y = Math.PI / 2;
    inner.position.z = 0.016;
    ear.add(outer, inner);
    head.add(ear);
    ears.push(ear);
  }
  const nose = solid(new THREE.SphereGeometry(0.022, 10, 8), felt(catColors.nose));
  nose.scale.set(1.2, 0.8, 0.8);
  nose.position.set(0, -0.022, 0.218);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.085, 0.09);
  const chin = solid(new THREE.SphereGeometry(0.05, 14, 10), felt(catColors.bib));
  chin.scale.set(1, 0.55, 1.1);
  chin.position.set(0, -0.01, 0.055);
  jaw.add(chin);
  head.add(nose, jaw);
  return { head, jaw, ears: [ears[0], ears[1]], lids };
}

/** Builds the cat. He faces +z and stands on y = 0, about a hen and a bit tall when he sits. */
export function buildSoot(): Cat {
  const rand = seeded(57);
  const root = new THREE.Group();
  root.name = 'soot';
  const legs: THREE.Object3D[] = [];
  const bodies = { sitting: sitting(rand), walking: walking(rand, legs), loaf: loaf(rand) };
  for (const name of catBodies) root.add(bodies[name].group);
  const cat: Cat = { root, bodies, legs, ...buildHead(rand) };
  wear(cat, 'sitting');
  // Only the room's main lamp casts shadows, and he never goes indoors.
  root.traverse((object) => (object.castShadow = false));
  return cat;
}

/** Swaps the body under his head. */
export function wear({ bodies, head }: Cat, body: CatBody): void {
  for (const name of catBodies) bodies[name].group.visible = name === body;
  bodies[body].neck.add(head);
}
