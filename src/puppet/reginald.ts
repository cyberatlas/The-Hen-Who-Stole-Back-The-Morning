import * as THREE from 'three/webgpu';
import {
  cutout, felt, foldedCard, Form, paper, pin, seeded, shingle, solid, wire,
  type Random,
} from './craft';

/**
 * Reginald's colours. He is silver and slate where Maude is russet, so they never
 * blur together. Greys lean lilac, because lamplight turns cream into gold.
 */
export const roosterColors = {
  slate: 0x6b7094,
  slateDark: 0x3a3c5a,
  silver: 0xc9c8dc,
  silverShade: 0x8f8ca8,
  bottle: 0x2f7f80,
  ink: 0x34509a,
  plum: 0x6a3a62,
  red: 0xc01a30,
  beak: 0x8d8490,
  beakDark: 0x57505c,
  leg: 0xa9a0ac,
  eye: 0xf0ebee,
  pupil: 0x17121a,
} as const;

export const roosterJoints = [
  'body', 'neck', 'head', 'jaw', 'comb', 'wattleRight', 'wattleLeft', 'wingRight', 'wingLeft', 'tail',
] as const;
export type RoosterJoint = (typeof roosterJoints)[number];

/** Eye cards, swapped by hand between poses. */
export const eyeCards = ['proud', 'shut', 'wide', 'worried'] as const;
export type EyeCard = (typeof eyeCards)[number];

export interface Rooster {
  root: THREE.Group;
  joints: Record<RoosterJoint, THREE.Object3D>;
  /** The card showing on each side. Only one of a set is visible. */
  eyes: Record<'right' | 'left', Record<EyeCard, THREE.Object3D>>;
  /** His own copies of the paper and felt grain, so they can shift with each pose. */
  grain: THREE.Texture[];
}

/** From his feet to the top of his comb, before scaling. */
export const ROOSTER_HEIGHT = 2.35;

const HIP = 0.72;
const RIGHT = 1;
const LEFT = -1;
type Side = typeof RIGHT | typeof LEFT;
type MakeJoint = (name: RoosterJoint, parent: THREE.Object3D, x: number, y: number, z: number) => THREE.Group;

function tint(from: number, to: number, amount: number, rand: Random): THREE.Color {
  const color = new THREE.Color(from).lerp(new THREE.Color(to), THREE.MathUtils.clamp(amount, 0, 1));
  return color.offsetHSL((rand() - 0.5) * 0.015, 0, (rand() - 0.5) * 0.05);
}

/** Builds the rooster. He faces +z and stands on y = 0, chest out. */
export function buildReginald(): Rooster {
  const rand = seeded(73);
  const root = new THREE.Group();
  root.name = 'reginald';
  const joints = {} as Rooster['joints'];
  const joint: MakeJoint = (name, parent, x, y, z) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    parent.add(group);
    joints[name] = group;
    return group;
  };

  // The body tips at the hips, over legs that stay planted.
  const body = joint('body', root, 0, HIP, 0);
  addBody(body, rand);
  addTail(joint('tail', body, 0, 0.24, -0.3));
  const neck = joint('neck', body, 0, 0.5, 0.2);
  addNeck(neck, rand);
  const head = joint('head', neck, 0, 0.66, 0.07);
  const eyes = addHead(head, joint, rand);
  for (const side of [RIGHT, LEFT] as const) {
    addWing(joint(side === RIGHT ? 'wingRight' : 'wingLeft', body, 0.27 * side, 0.36, 0.2), side, rand);
    addLeg(root, side, rand);
  }
  return { root, joints, eyes, grain: ownGrain(root) };
}

/** Gives him his own copy of each shared texture, so shifting it moves nobody else's. */
function ownGrain(root: THREE.Object3D): THREE.Texture[] {
  const textures = new Map<THREE.Texture, THREE.Texture>();
  const materials = new Map<THREE.Material, THREE.Material>();
  const copy = (texture: THREE.Texture | null): THREE.Texture | null => {
    if (!texture) return null;
    let own = textures.get(texture);
    if (!own) {
      own = texture.clone();
      own.needsUpdate = true;
      textures.set(texture, own);
    }
    return own;
  };
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const shared = object.material as THREE.MeshStandardMaterial;
    if (!materials.has(shared)) {
      const own = shared.clone();
      own.map = copy(shared.map);
      own.bumpMap = copy(shared.bumpMap);
      materials.set(shared, own);
    }
    object.material = materials.get(shared)!;
  });
  return [...textures.values()];
}

function addBody(body: THREE.Object3D, rand: Random): void {
  const form = new Form([
    { z: -0.42, y: 0.16, w: 0.1, h: 0.11 },
    { z: -0.24, y: 0.13, w: 0.2, h: 0.2 },
    { z: 0.0, y: 0.18, w: 0.27, h: 0.28 },
    { z: 0.22, y: 0.32, w: 0.28, h: 0.3 },
    { z: 0.32, y: 0.5, w: 0.19, h: 0.2 },
  ]);
  body.add(form.mesh(felt(roosterColors.slateDark), rand));
  body.add(shingle(form, {
    length: 0.19, width: 0.14, along: [0.04, 0.95], around: [0, Math.PI * 2], lift: 0.1,
    color: (_t, around, r) => tint(roosterColors.slate, roosterColors.slateDark, 0.35 - Math.cos(around) * 0.3 + r() * 0.3, r),
  }, rand));
  // A silver saddle over the hips, falling towards the tail.
  for (const [from, to] of [[0, 1.15], [Math.PI * 2 - 1.15, Math.PI * 2]] as const) {
    body.add(shingle(form, {
      length: 0.3, width: 0.075, along: [0.16, 0.5], around: [from, to], lift: 0.13,
      color: (_t, _a, r) => tint(roosterColors.silver, roosterColors.silverShade, r() * 0.7, r),
    }, rand));
  }
}

/** The cape: long, narrow silver feathers that spill over his shoulders. */
function addNeck(neck: THREE.Object3D, rand: Random): void {
  const form = new Form([
    { z: 0, y: -0.06, w: 0.22, h: 0.22 },
    { z: 0.02, y: 0.18, w: 0.155, h: 0.16 },
    { z: 0.05, y: 0.42, w: 0.11, h: 0.115 },
    { z: 0.06, y: 0.7, w: 0.09, h: 0.095 },
  ], 12);
  neck.add(form.mesh(felt(roosterColors.silverShade), rand));
  neck.add(shingle(form, {
    length: 0.31, width: 0.085, along: [0.06, 0.93], around: [0, Math.PI * 2], lift: 0.17,
    color: (along, _a, r) => tint(roosterColors.silverShade, roosterColors.silver, 0.25 + along * 0.6 + r() * 0.3, r),
  }, rand));
}

function addHead(head: THREE.Object3D, joint: MakeJoint, rand: Random): Rooster['eyes'] {
  const skull = new Form([
    { z: -0.13, y: 0, w: 0.09, h: 0.1 },
    { z: -0.04, y: 0.02, w: 0.115, h: 0.13 },
    { z: 0.05, y: 0.015, w: 0.105, h: 0.12 },
    { z: 0.14, y: -0.01, w: 0.065, h: 0.075 },
  ], 4);
  head.add(skull.mesh(felt(roosterColors.silverShade), rand, { wobble: 0.003 }));

  const red = felt(roosterColors.red);
  const comb = joint('comb', head, 0, 0.1, 0);
  comb.add(cutout([
    [-0.16, -0.04], [-0.27, 0.06], [-0.19, 0.1], [-0.24, 0.23], [-0.12, 0.17], [-0.11, 0.34], [-0.03, 0.2],
    [0.03, 0.36], [0.07, 0.19], [0.15, 0.28], [0.14, 0.11], [0.19, 0.06], [0.16, -0.03], [0, -0.05],
  ], 0.05, red));

  const eyes = {} as Rooster['eyes'];
  for (const side of [RIGHT, LEFT] as const) {
    const face = new THREE.Group();
    face.position.set(0.1 * side, 0.03, 0.055);
    face.rotation.y = (Math.PI / 2 - 0.6) * side;
    head.add(face);
    const cheek = solid(new THREE.SphereGeometry(0.092, 20, 14), red);
    cheek.scale.set(1, 1.2, 0.6);
    cheek.position.set(0, -0.016, -0.036);
    face.add(cheek);
    const cards = {} as Record<EyeCard, THREE.Object3D>;
    for (const name of eyeCards) {
      cards[name] = eyeCard(name, side);
      cards[name].position.z = 0.02;
      cards[name].visible = name === 'proud';
      face.add(cards[name]);
    }
    eyes[side === RIGHT ? 'right' : 'left'] = cards;

    const wattle = joint(side === RIGHT ? 'wattleRight' : 'wattleLeft', head, 0.045 * side, -0.08, 0.075);
    wattle.add(cutout([[0, 0.03], [0.05, -0.07], [0.055, -0.18], [0, -0.24], [-0.055, -0.17], [-0.04, -0.06]], 0.028, red));
  }

  const upper = beakHalf(0.19, 0.066, foldedCard(roosterColors.beak));
  upper.position.set(0, -0.008, 0.13);
  upper.rotation.x = 0.16;
  const jaw = joint('jaw', head, 0, -0.034, 0.12);
  const lower = beakHalf(0.17, 0.056, foldedCard(roosterColors.beak));
  lower.scale.y = 0.55;
  lower.rotation.x = 0.24;
  // A felt tongue, seen only when he means it.
  const tongue = solid(new THREE.SphereGeometry(0.03, 10, 8), felt(roosterColors.red));
  tongue.scale.set(0.8, 0.4, 2.2);
  tongue.position.set(0, 0.006, 0.06);
  tongue.rotation.x = 0.2;
  jaw.add(lower, tongue);
  head.add(upper);
  return eyes;
}

function disc(radius: number, thickness: number, color: number): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 24);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, paper(color));
}

/** The upper part of a circle, cut straight across. */
function lid(radius: number, cover: number): THREE.Mesh {
  const start = Math.asin(1 - 2 * cover);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, start, Math.PI - start, false);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 20 });
  return solid(geometry, felt(roosterColors.silverShade));
}

function eyeCard(name: EyeCard, side: Side): THREE.Group {
  const group = new THREE.Group();
  const radius = name === 'wide' ? 0.076 : 0.062;
  if (name === 'shut') {
    group.add(disc(radius, 0.014, roosterColors.silverShade));
    // One drawn-on lash line, curved like a smile: he is enjoying himself.
    const line = solid(new THREE.TorusGeometry(radius * 0.62, 0.007, 5, 14, Math.PI), paper(roosterColors.pupil));
    line.position.set(0, -radius * 0.2, 0.01);
    group.add(line);
    return group;
  }
  group.add(disc(radius, 0.012, roosterColors.eye));
  const pupil = disc(radius * (name === 'wide' ? 0.3 : 0.48), 0.008, roosterColors.pupil);
  // Forward on the card is a different way on each side.
  const forward = name === 'worried' ? 0.1 : 0.16;
  pupil.position.set(-side * radius * forward, name === 'worried' ? -radius * 0.25 : 0, 0.01);
  const glint = disc(radius * 0.12, 0.004, 0xffffff);
  glint.position.set(pupil.position.x - radius * 0.12, pupil.position.y + radius * 0.14, 0.016);
  group.add(pupil, glint);
  if (name !== 'wide') {
    const cover = lid(radius * 1.12, name === 'proud' ? 0.42 : 0.36);
    cover.position.z = 0.017;
    // Level looks down on you. Tipped up at the beak, it frets.
    cover.rotation.z = name === 'proud' ? 0.06 * side : -0.5 * side;
    group.add(cover);
  }
  return group;
}

function beakHalf(length: number, width: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.ConeGeometry(width, length, 4);
  geometry.rotateY(Math.PI / 2);
  geometry.translate(0, length / 2, 0);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, material);
}

function addWing(wing: THREE.Object3D, side: Side, rand: Random): void {
  const form = new Form([
    { z: -0.5, y: -0.1, w: 0.02, h: 0.08 },
    { z: -0.32, y: -0.1, w: 0.042, h: 0.15 },
    { z: -0.08, y: -0.05, w: 0.055, h: 0.18 },
    { z: 0.08, y: 0, w: 0.04, h: 0.13 },
  ], 4);
  wing.add(form.mesh(felt(roosterColors.slateDark), rand, { segments: 12, sides: 14, wobble: 0.002 }));
  const outer: [number, number] = side === RIGHT ? [0.12, Math.PI - 0.12] : [Math.PI + 0.12, Math.PI * 2 - 0.12];
  const inset: [number, number] = [outer[0] + 0.45, outer[1] - 0.4];
  wing.add(
    shingle(form, {
      length: 0.29, width: 0.085, along: [0.12, 0.42], around: inset, lift: 0.02,
      color: (_t, _a, r) => tint(roosterColors.slateDark, roosterColors.ink, r(), r),
    }, rand),
    shingle(form, {
      length: 0.13, width: 0.085, along: [0.36, 0.95], around: outer, lift: 0.05,
      // One silver bar across the wing, like a stripe on a sleeve.
      color: (t, _a, r) => (t < 0.5 ? tint(roosterColors.silver, roosterColors.silverShade, r() * 0.4, r) : tint(roosterColors.slate, roosterColors.plum, r() * 0.7, r)),
    }, rand),
  );
  const head = pin(0.026);
  const shoulder = form.surface(0.84, side * Math.PI * 0.5);
  head.position.copy(shoulder.position).addScaledVector(shoulder.normal, 0.024);
  wing.add(head);
}

/** One long tail feather cut from card: up, over and down again. */
function sickle(length: number, width: number, curl: number, color: number): THREE.Mesh {
  const spine: THREE.Vector2[] = [];
  const at = new THREE.Vector2(0, 0);
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    spine.push(at.clone());
    // Starts leaning back a little, then turns further back and down.
    const angle = 1.62 + curl * (i / steps) ** 1.25;
    at.add(new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(length / steps));
  }
  const upper: [number, number][] = [];
  const lower: [number, number][] = [];
  spine.forEach((point, i) => {
    const s = i / steps;
    const ahead = spine[Math.min(steps, i + 1)].clone().sub(spine[Math.max(0, i - 1)]).normalize();
    const half = width * 0.5 * Math.min(1, 0.35 + s * 2) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (s - 0.5) / 0.5) ** 2));
    upper.push([point.x - ahead.y * half, point.y + ahead.x * half]);
    lower.push([point.x + ahead.y * half, point.y - ahead.x * half]);
  });
  return cutout([...upper, ...lower.reverse()], 0.014, paper(color), false);
}

function addTail(tail: THREE.Object3D): void {
  const { bottle, ink, plum } = roosterColors;
  // Longest in the middle, shorter and lower towards the outside.
  const plan = [
    { length: 1.6, width: 0.19, curl: 2.5, lean: 0.06, tip: 0.18, color: bottle },
    { length: 1.46, width: 0.185, curl: 2.3, lean: 0.17, tip: 0.02, color: ink },
    { length: 1.26, width: 0.175, curl: 2.05, lean: 0.29, tip: -0.16, color: bottle },
    { length: 1.04, width: 0.165, curl: 1.8, lean: 0.42, tip: -0.36, color: plum },
    { length: 0.82, width: 0.15, curl: 1.5, lean: 0.55, tip: -0.58, color: ink },
  ];
  for (const side of [RIGHT, LEFT] as const) {
    plan.forEach(({ length, width, curl, lean, tip, color }, i) => {
      const feather = sickle(length * (side === RIGHT ? 1 : 0.95), width, curl, color);
      feather.rotation.order = 'YXZ';
      feather.rotation.set(tip, lean * side, -lean * 0.35 * side);
      feather.position.set(side * (0.015 + i * 0.016), -i * 0.02, 0);
      tail.add(feather);
    });
    const head = pin(0.024);
    head.position.set(side * 0.12, 0.0, 0.0);
    tail.add(head);
  }
}

function addLeg(root: THREE.Object3D, side: Side, rand: Random): void {
  const leg = new THREE.Group();
  leg.position.set(0.13 * side, HIP, 0);
  root.add(leg);
  const drumstick = new Form([
    { z: -0.01, y: -0.27, w: 0.042, h: 0.042 },
    { z: 0, y: -0.1, w: 0.085, h: 0.095 },
    { z: 0, y: 0.08, w: 0.11, h: 0.13 },
  ], 6);
  leg.add(drumstick.mesh(felt(roosterColors.slateDark), rand, { segments: 10, sides: 14 }));

  const wrap = paper(roosterColors.leg);
  const claw = paper(roosterColors.beakDark);
  const top = -0.24;
  const floor = -HIP + 0.026;
  leg.add(wire(new THREE.Vector3(0, top, -0.01), new THREE.Vector3(0, floor, 0), 0.026, wrap));
  for (let y = top - 0.05; y > floor + 0.02; y -= 0.045) {
    const band = solid(new THREE.TorusGeometry(0.026, 0.006, 5, 12), wrap);
    band.rotation.x = Math.PI / 2 + 0.15;
    band.position.y = y;
    leg.add(band);
  }
  // A spur, which he has never used.
  leg.add(wire(new THREE.Vector3(0, floor + 0.14, 0), new THREE.Vector3(0, floor + 0.17, -0.1), 0.012, claw));

  const foot = new THREE.Group();
  foot.position.y = floor;
  foot.rotation.y = 0.22 * side;
  leg.add(foot);
  for (const [angle, reach] of [[-0.55, 0.17], [0, 0.21], [0.55, 0.17], [Math.PI, 0.1]] as const) {
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const knuckle = out.clone().multiplyScalar(reach * 0.5).setY(0.012);
    const tip = out.clone().multiplyScalar(reach).setY(-0.005);
    foot.add(wire(new THREE.Vector3(), knuckle, 0.021, wrap), wire(knuckle, tip, 0.018, wrap));
    foot.add(wire(tip, out.clone().multiplyScalar(reach + 0.035).setY(-0.014), 0.009, claw));
  }
}
