import * as THREE from 'three/webgpu';
import {
  cutout, featherGeometry, featherPaper, felt, foldedCard, Form, ownGrain, paper, pin, seeded, shingle, solid, wire,
  type Random,
} from './craft';
import type { OwlColors, OwlDesign } from './owlDesigns';

export const owlJoints = ['body', 'head', 'jaw', 'tuftRight', 'tuftLeft', 'legRight', 'legLeft', 'tail', 'foldedRight', 'foldedLeft'] as const;
export type OwlJoint = (typeof owlJoints)[number];

/** Eye cards, swapped by hand between poses. */
export const owlEyes = ['mild', 'wide', 'keen', 'shut'] as const;
export type OwlEye = (typeof owlEyes)[number];

/** An open wing. Folded ones are a piece of their own, swapped in between poses. */
export interface OwlWing {
  shoulder: THREE.Group;
  hand: THREE.Group;
  /** Spreads the feathers like a hand of cards: 0 is a shut fan, 1 a full one. */
  spread(amount: number): void;
}

export interface OwlPuppet {
  root: THREE.Group;
  joints: Record<OwlJoint, THREE.Object3D>;
  /** Right, then left. */
  wings: [OwlWing, OwlWing];
  eyes: [Record<OwlEye, THREE.Object3D>, Record<OwlEye, THREE.Object3D>];
  tailSpread(amount: number): void;
  /** Its own copies of the paper and felt grain, so they can shift with each pose. */
  grain: THREE.Texture[];
  /** From its feet to the top of its head, not counting ears. */
  height: number;
}

/** Its body tips here, just above its feet, so they stay planted. */
export const OWL_HIP = 0.34;
const RIGHT = 1;
const LEFT = -1;
type Side = typeof RIGHT | typeof LEFT;

function tint(from: number, to: number, amount: number, rand: Random): THREE.Color {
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
/** It has several hundred of these, so each is cut a little simpler than Maude's. */
const plainFeather = featherGeometry(undefined, 5);

interface Quill {
  at: THREE.Vector3;
  length: number;
  width: number;
  /** Which way it points: 0 is down, positive is away from the body. */
  open: number;
  shut: number;
  color: THREE.Color;
}

/** Feathers pinned in a row, that open and close like a hand of cards. */
function fan(quills: Quill[], side: Side, bars: boolean): { mesh: THREE.InstancedMesh; spread(amount: number): void } {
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

/** Builds the Owl, standing with its wings folded. */
export function buildOwl(design: OwlDesign): OwlPuppet {
  const rand = seeded(433);
  const root = new THREE.Group();
  root.name = `owl-${design.id}`;
  const joints = {} as OwlPuppet['joints'];
  const joint = (name: OwlJoint, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    parent.add(group);
    joints[name] = group;
    return group;
  };

  const body = joint('body', root, 0, OWL_HIP, 0);
  addBody(body, design, rand);
  const tailSpread = addTail(joint('tail', body, 0, 0.3 - OWL_HIP, -0.2), design, rand);
  const head = joint('head', body, 0, design.head.y - OWL_HIP, 0);
  const eyes = addHead(head, joint, design, rand);
  const [x, y, z] = design.shoulder;
  const wings = ([RIGHT, LEFT] as const).map((side) => {
    addFolded(joint(side === RIGHT ? 'foldedRight' : 'foldedLeft', body, x * side, y - OWL_HIP, z), side, design, rand);
    const wing = openWing(side, design, rand);
    wing.shoulder.position.set(x * side * 0.8, y - OWL_HIP, z - 0.06);
    wing.shoulder.visible = false;
    body.add(wing.shoulder);
    addLeg(joint(side === RIGHT ? 'legRight' : 'legLeft', body, 0.17 * side, 0, 0.05), side, design.colors, rand);
    return wing;
  }) as OwlPuppet['wings'];
  if (design.wears === 'napkin') body.add(napkin(design));
  if (design.wears === 'bow') body.add(bow(design));
  return { root, joints, wings, eyes, tailSpread, grain: ownGrain(root), height: design.head.y + design.head.high * 1.55 };
}

function addBody(body: THREE.Object3D, design: OwlDesign, rand: Random): void {
  const { colors } = design;
  const form = new Form(design.body, 4);
  const pieces = new THREE.Group();
  pieces.position.y = -OWL_HIP;
  pieces.add(form.mesh(felt(colors.backDark), rand));
  const front = 1.25;
  const pale = (along: number, around: number, r: Random) => {
    const base = tint(colors.chest, colors.mark, r() * 0.14, r);
    const across = around - Math.PI;
    // Bars go round it, streaks run down it, and spots fall where they like.
    const marked = design.chest === 'bars' ? Math.sin(along * 42 + Math.abs(across) * 1.6) > 0.35 && along < 0.8
      : design.chest === 'streaks' ? Math.sin(across * 13) > 0.45
        : r() < 0.13;
    return marked ? base.lerp(new THREE.Color(colors.mark), 0.8) : base;
  };
  pieces.add(shingle(form, { feather: plainFeather, length: 0.17, width: 0.12, along: [0.05, 0.97], around: [Math.PI - front, Math.PI + front], lift: 0.1, color: pale }, rand));
  for (const around of [[-0.1, Math.PI - front + 0.12], [Math.PI + front - 0.12, Math.PI * 2 + 0.1]] as [number, number][]) {
    pieces.add(shingle(form, { feather: plainFeather,
      length: 0.22, width: 0.15, along: [0.05, 0.97], around, lift: 0.09,
      color: (_t, _a, r) => tint(colors.back, colors.backDark, r() * 0.75, r),
    }, rand));
  }
  body.add(pieces);
}

function addTail(tail: THREE.Object3D, { colors, tail: length }: OwlDesign, rand: Random): (amount: number) => void {
  const quills = [0, -1, 1, -2, 2, -3, 3].map((place, i): Quill => ({
    at: new THREE.Vector3(place * 0.035, 0, -i * 0.006),
    length: length * (1 - Math.abs(place) * 0.03), width: 0.17,
    open: place * 0.24, shut: place * 0.035, color: tint(colors.wing, colors.back, rand() * 0.6, rand),
  }));
  const { mesh, spread } = fan(quills, RIGHT, true);
  tail.add(mesh);
  return spread;
}

/** Lying along its side: a flat felt piece with paper feathers, like Reginald's. */
function addFolded(wing: THREE.Object3D, side: Side, { colors, shoulder, tail }: OwlDesign, rand: Random): void {
  const long = shoulder[1] - 0.2;
  const form = new Form([
    { z: -0.26, y: -long, w: 0.02, h: 0.06 },
    { z: -0.17, y: -long * 0.66, w: 0.05, h: 0.16 },
    { z: -0.05, y: -long * 0.28, w: 0.075, h: 0.24 },
    { z: 0, y: 0.08, w: 0.06, h: 0.17 },
  ], 4);
  wing.add(form.mesh(felt(colors.backDark), rand, { segments: 12, sides: 14, wobble: 0.002 }));
  const outer: [number, number] = side === RIGHT ? [0.1, Math.PI - 0.1] : [Math.PI + 0.1, Math.PI * 2 - 0.1];
  wing.add(
    shingle(form, { feather: plainFeather,
      length: 0.24 + tail * 0.24, width: 0.11, along: [0.14, 0.4], around: [outer[0] + 0.35, outer[1] - 0.35], lift: 0.01,
      color: (t, _a, r) => tint(t < 0.24 ? colors.wingBar : colors.wing, colors.wingBar, r() * 0.4, r),
    }, rand),
    shingle(form, { feather: plainFeather,
      length: 0.18, width: 0.12, along: [0.42, 0.96], around: outer, lift: 0.05,
      // A pale edge halfway down, where the short feathers stop.
      color: (t, _a, r) => (t < 0.5 ? tint(colors.chest, colors.wing, 0.2 + r() * 0.4, r) : tint(colors.wing, colors.backDark, r() * 0.7, r)),
    }, rand),
  );
  const head = pin(0.032);
  const at = form.surface(0.86, side * Math.PI * 0.5);
  head.position.copy(at.position).addScaledVector(at.normal, 0.03);
  wing.add(head);
}

/**
 * Spread, the wing reaches out sideways with its feathers hanging towards the tail. Tip the
 * body forward and that is an owl in flight. Wire bones, paper feathers, two pins.
 */
function openWing(side: Side, { colors, wing }: OwlDesign, rand: Random): OwlWing {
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
function plate(points: [number, number][], thickness: number, material: THREE.Material): THREE.Mesh {
  const mesh = cutout(points, thickness, material);
  mesh.geometry.rotateY(Math.PI / 2);
  return mesh;
}

function disc(radius: number, thickness: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 32);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, material);
}

type MakeJoint = (name: OwlJoint, parent: THREE.Object3D, x: number, y: number, z: number) => THREE.Group;

function addHead(head: THREE.Object3D, joint: MakeJoint, design: OwlDesign, rand: Random): OwlPuppet['eyes'] {
  const { colors, head: size, eye, tuft } = design;
  const { wide, high, deep } = size;
  // The head turns about the neck, so the skull sits above its joint.
  const skull = new THREE.Group();
  skull.position.y = high * 0.55;
  head.add(skull);
  const form = new Form([-1, -0.35, 0.35, 1].map((z) => ({ z: z * deep, y: 0, w: wide, h: high })), 2.3);
  skull.add(form.mesh(felt(colors.back), rand, { wobble: 0.004 }));
  skull.add(shingle(form, { feather: plainFeather,
    length: 0.17, width: 0.12, along: [0.04, 0.84], around: [0, Math.PI * 2], lift: 0.08,
    color: (_t, _a, r) => tint(colors.back, colors.backDark, r() * 0.7, r),
  }, rand));

  const face = new THREE.Group();
  face.position.z = deep * (design.face === 'heart' ? 0.88 : 1);
  skull.add(face);
  const eyes = ([RIGHT, LEFT] as const).map((side) => {
    const half = faceHalf(side, design, rand);
    face.add(half);
    const socket = new THREE.Group();
    socket.position.set(eye.apart * side, eye.y, 0.085);
    socket.rotation.y = 0.2 * side;
    face.add(socket);
    const cards = {} as Record<OwlEye, THREE.Object3D>;
    for (const name of owlEyes) {
      cards[name] = eyeCard(name, side, design);
      cards[name].visible = name === 'mild';
      socket.add(cards[name]);
    }

    const ear = joint(side === RIGHT ? 'tuftRight' : 'tuftLeft', face, tuft.apart * side, eye.y + eye.radius * 1.05, tuft.length > 0.3 ? 0.05 : 0.1);
    const quills = Array.from({ length: tuft.count }, (_, i): Quill => ({
      at: new THREE.Vector3(side * i * 0.022, 0, i * 0.008), length: tuft.length * (1 - i * 0.16), width: tuft.width,
      open: Math.PI - tuft.lean - i * 0.13, shut: 0, color: tint(i % 2 ? colors.back : colors.rim, colors.backDark, rand() * 0.3, rand),
    }));
    const feathers = fan(quills, side, false).mesh;
    // Swept back a little, or tall ears vanish when he is seen from the side.
    feathers.rotation.y = tuft.length > 0.3 ? 0.55 * side : 0;
    ear.add(feathers);
    return cards;
  }) as OwlPuppet['eyes'];

  // The beak hangs down between its eyes, and opens at the bottom.
  const hook = (long: number, thick: number) => {
    const geometry = new THREE.ConeGeometry(thick, long, 4);
    geometry.rotateY(Math.PI / 4);
    geometry.rotateX(Math.PI);
    geometry.translate(0, -long / 2, 0);
    return solid(geometry, foldedCard(colors.beak));
  };
  const upper = hook(0.21, 0.066);
  upper.position.set(0, eye.y - 0.035, 0.12);
  upper.rotation.x = -0.22;
  const jaw = joint('jaw', face, 0, eye.y - 0.075, 0.085);
  const lower = hook(0.12, 0.045);
  lower.rotation.x = -0.05;
  jaw.add(lower);
  face.add(upper);
  return eyes;
}

/** One half of its flat face, folded back from the middle like a card. */
function faceHalf(side: Side, { colors, face, head, eye }: OwlDesign, rand: Random): THREE.Group {
  const half = new THREE.Group();
  half.rotation.y = 0.2 * side;
  const { wide, high } = head;
  const rimQuills: Quill[] = [];
  const bristle = (x: number, y: number, angle: number, length: number) => rimQuills.push({
    at: new THREE.Vector3(x, y, -0.012), length, width: length * 0.6, open: angle, shut: angle, color: tint(colors.rim, colors.back, rand() * 0.35, rand),
  });

  if (face === 'heart') {
    const outline: [number, number][] = [[0, high * 0.42], [0.09, high * 0.68], [0.22, high * 0.74], [0.33, high * 0.5], [0.34, high * 0.1], [0.25, -high * 0.36], [0.11, -high * 0.72], [0, -high * 0.86]];
    const cut = (grow: number) => outline.map(([x, y]): [number, number] => [x * grow * side, y * grow]);
    const back = plate(cut(1.1), 0.03, felt(colors.rim));
    const front = plate(cut(1), 0.03, paper(colors.face));
    front.position.z = 0.03;
    // A soft smudge around the eye, cut from darker paper.
    const smudge = disc(eye.radius * 1.5, 0.008, paper(tint(colors.face, colors.rim, 0.45, () => 0.5).getHex()));
    smudge.scale.set(0.85, 1.15, 1);
    smudge.position.set(eye.apart * side, eye.y - 0.012, 0.048);
    half.add(back, front, smudge);
    return half;
  }

  const radius = face === 'rings' ? high * 0.62 : high * 0.63;
  const centre = new THREE.Vector2(side * (face === 'rings' ? wide * 0.42 : wide * 0.46), face === 'rings' ? 0 : -0.01);
  // Stuffing behind the disc, or from the side it is a mask held up in front of the head.
  const cheek = solid(new THREE.SphereGeometry(radius * 0.97, 24, 16), felt(colors.back));
  cheek.scale.z = 0.9;
  cheek.position.set(centre.x, centre.y, -radius * 0.45);
  half.add(cheek);
  // The rings of a tree, or one plain disc.
  const layers = face === 'rings' ? [1, 0.82, 0.64, 0.46] : [1, 0.62];
  layers.forEach((share, i) => {
    const color = i % 2 ? (face === 'rings' ? colors.rim : tint(colors.face, colors.chest, 0.7, () => 0.5).getHex()) : colors.face;
    const layer = disc(radius * share, 0.022, i === 0 ? felt(color) : paper(color));
    // Each ring sits closer to the eye than the last.
    layer.position.set(THREE.MathUtils.lerp(centre.x, eye.apart * side, i / 3), THREE.MathUtils.lerp(centre.y, eye.y, i / 3), i * 0.017);
    half.add(layer);
  });
  for (let i = 0; i < 17; i++) {
    // All round, except where the two discs meet.
    const out = -0.5 + (i / 16) * (Math.PI + 1.0);
    const angle = out;
    bristle(centre.x + Math.sin(angle) * radius * 0.86 * side, centre.y - Math.cos(angle) * radius * 0.86, angle, 0.15);
  }
  half.add(fan(rimQuills, side, false).mesh);
  return half;
}

/** The upper part of a circle, cut straight across. */
function lid(radius: number, cover: number, color: number): THREE.Mesh {
  const start = Math.asin(1 - 2 * cover);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, start, Math.PI - start, false);
  shape.closePath();
  return solid(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false, curveSegments: 20 }), felt(color));
}

function eyeCard(name: OwlEye, side: Side, { colors, eye }: OwlDesign): THREE.Group {
  const group = new THREE.Group();
  const radius = eye.radius * (name === 'wide' ? 1.18 : 1);
  const skin = tint(colors.face, colors.rim, 0.35, () => 0.5).getHex();
  if (name === 'shut') {
    group.add(disc(radius, 0.02, felt(skin)));
    const line = solid(new THREE.TorusGeometry(radius * 0.7, 0.011, 5, 16, Math.PI), paper(colors.pupil));
    // Curved down, like somebody well fed.
    line.rotation.z = Math.PI;
    line.position.set(0, radius * 0.25, 0.014);
    group.add(line);
    return group;
  }
  group.add(disc(radius, 0.02, paper(colors.eye)));
  const pupil = disc(radius * eye.pupil * (name === 'wide' ? 0.72 : name === 'keen' ? 1.12 : 1), 0.01, paper(colors.pupil));
  pupil.position.set(-side * radius * 0.08, 0, 0.014);
  const glint = disc(radius * 0.15, 0.005, paper(0xffffff));
  glint.position.set(pupil.position.x - radius * 0.16, radius * 0.2, 0.021);
  group.add(pupil, glint);
  if (name !== 'wide') {
    const cover = lid(radius * 1.1, name === 'mild' ? 0.3 : 0.34, skin);
    cover.position.z = 0.024;
    // Level is only polite. Tipped down at the beak, it is thinking about supper.
    cover.rotation.z = name === 'keen' ? 0.42 * side : -0.08 * side;
    group.add(cover);
  }
  return group;
}

function addLeg(leg: THREE.Object3D, side: Side, colors: OwlColors, rand: Random): void {
  const trouser = new Form([
    { z: 0, y: -0.27, w: 0.06, h: 0.065 },
    { z: 0, y: -0.12, w: 0.1, h: 0.11 },
    { z: 0, y: 0.06, w: 0.13, h: 0.15 },
  ], 5);
  leg.add(trouser.mesh(felt(colors.leg), rand, { segments: 10, sides: 14 }));
  const wrap = paper(colors.leg);
  const claw = paper(colors.claw);
  const foot = new THREE.Group();
  foot.position.y = -OWL_HIP + 0.04;
  foot.rotation.y = 0.15 * side;
  leg.add(foot, wire(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, -OWL_HIP + 0.05, 0), 0.04, wrap));
  for (const [angle, reach] of [[-0.5, 0.15], [0, 0.18], [0.5, 0.15], [Math.PI, 0.1]] as const) {
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const tip = out.clone().multiplyScalar(reach);
    foot.add(wire(new THREE.Vector3(), tip, 0.03, wrap));
    foot.add(wire(tip, out.clone().multiplyScalar(reach + 0.07).setY(-0.03), 0.014, claw));
  }
}

/** Points on its chest, a little proud of the feathers. `along` and `around` as in Form. */
function onChest(design: OwlDesign): (along: number, around: number, out: number) => THREE.Vector3 {
  const form = new Form(design.body, 4);
  return (along, around, out) => {
    const { position, normal } = form.surface(along, around);
    position.addScaledVector(normal, out);
    position.y -= OWL_HIP;
    return position;
  };
}

/** A bow tie of folded paper. */
function bow(design: OwlDesign): THREE.Group {
  const group = new THREE.Group();
  const at = onChest(design)(0.7, Math.PI, 0.075);
  for (const side of [RIGHT, LEFT]) {
    const wing = plate([[0, 0.035], [0.17 * side, 0.095], [0.185 * side, 0], [0.17 * side, -0.095], [0, -0.035]], 0.03, paper(design.colors.cloth));
    wing.rotation.y = -0.3 * side;
    group.add(wing);
  }
  const knot = solid(new THREE.BoxGeometry(0.075, 0.09, 0.06), paper(design.colors.cloth));
  knot.position.z = 0.02;
  group.add(knot);
  group.position.copy(at);
  group.scale.setScalar(0.85);
  group.rotation.x = -0.05;
  return group;
}

/** A checked napkin, tied round its neck and pressed flat to its chest. */
function napkin(design: OwlDesign): THREE.Group {
  const group = new THREE.Group();
  const chest = onChest(design);
  const size = 8;
  const shades = [design.colors.cloth, 0xddd8e2].map((color) => {
    const material = foldedCard(color);
    material.side = THREE.DoubleSide;
    return material;
  });
  const corners: number[][] = [[], []];
  // A square hung by one corner fold: a triangle, narrower the lower it goes.
  const point = (i: number, j: number) => chest(0.9 - (j / size) * 0.55, Math.PI + ((i / size) * 2 - 1) * 0.95 * (1 - j / size), 0.085);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      // Woven checks: where two red threads cross, or two white ones.
      const list = corners[(i + j) % 2];
      for (const p of [a, c, b, a, d, c]) list.push(p.x, p.y, p.z);
    }
  }
  corners.forEach((points, i) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((_, n) => (n % 3 ? [] : [points[n], points[n + 1]])), 2));
    geometry.computeVertexNormals();
    group.add(solid(geometry, shades[i]));
  });
  return group;
}
