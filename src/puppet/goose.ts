import * as THREE from 'three/webgpu';
import { felt, foldedCard, Form, ownGrain, paper, pin, seeded, shingle, solid, wire, type Random } from './craft';
import type { GooseDesign } from './gooseDesigns';
import { addUniform, form, stampedForm } from './gooseKit';
import { disc, fan, LEFT, lid, openWing, plainFeather, plate, RIGHT, tint, type OpenWing, type Quill, type Side } from './plumage';

export const gooseJoints = [
  'body', 'neckLow', 'neckMiddle', 'neckHigh', 'head', 'jaw', 'browRight', 'browLeft', 'tail',
  'foldedRight', 'foldedLeft', 'mountRight', 'mountLeft', 'legRight', 'legLeft', 'footRight', 'footLeft',
  /** Where a carried thing hangs. */
  'beakTip',
] as const;
export type GooseJoint = (typeof gooseJoints)[number];

/** Eye cards, swapped by hand between poses. */
export const gooseEyes = ['tired', 'wide', 'stern', 'shut'] as const;
export type GooseEye = (typeof gooseEyes)[number];

/** Where a sheet of paper can be: in his bill, on his wing, or on the ground, before and after the stamp. */
export const sheets = ['bill', 'wing', 'ground', 'stamped'] as const;
export type Sheet = (typeof sheets)[number];

export interface GoosePuppet {
  root: THREE.Group;
  joints: Record<GooseJoint, THREE.Object3D>;
  /** Right, then left, as with everything that comes in twos. */
  wings: [OpenWing, OpenWing];
  eyes: [Record<GooseEye, THREE.Object3D>, Record<GooseEye, THREE.Object3D>];
  sheets: Record<Sheet, THREE.Object3D>;
  /** The flat of his back, for somebody to sit on. It moves with him. */
  seat: THREE.Object3D;
  tailSpread(amount: number): void;
  /** His own copies of the paper and felt grain, so they can shift with each pose. */
  grain: THREE.Texture[];
  /** From his feet to the top of his head, at attention. */
  height: number;
}

/** His body tips here, and his legs are pinned on here. */
export const GOOSE_HIP = 0.56;
/** From the hip down to the ankle. */
export const GOOSE_LEG = 0.52;

/** Builds a goose, standing with his neck straight up and his wings folded. */
export function buildGoose(design: GooseDesign): GoosePuppet {
  const rand = seeded(611);
  const root = new THREE.Group();
  root.name = `goose-${design.id}`;
  const joints = {} as GoosePuppet['joints'];
  const joint: MakeJoint = (name, parent, x, y, z) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    group.rotation.order = 'YXZ';
    parent.add(group);
    joints[name] = group;
    return group;
  };

  const body = joint('body', root, 0, GOOSE_HIP, 0);
  // Slices are measured from the ground, and the body from the hip.
  const trunk = new THREE.Group();
  trunk.position.y = -GOOSE_HIP;
  body.add(trunk);
  const form = new Form(design.body, 3.4);
  addBody(trunk, form, design, rand);
  const [last] = design.body;
  const tailSpread = addTail(joint('tail', trunk, 0, last.y + 0.02, last.z + 0.12), design, rand);

  const { at, low, high, piece } = design.neck;
  let below: THREE.Object3D = trunk;
  (['neckLow', 'neckMiddle', 'neckHigh'] as const).forEach((name, i) => {
    const part = i === 0 ? joint(name, below, 0, ...at) : joint(name, below, 0, piece, 0);
    const thick = (t: number) => THREE.MathUtils.lerp(low, high, Math.min(1, (i + t) / 2.6) ** 0.8);
    addNeckPiece(part, [thick(0), thick(1)], design, rand);
    below = part;
  });
  const head = joint('head', below, 0, piece, 0);
  const eyes = addHead(head, joint, design, rand);

  const widest = Math.max(...design.body.map(({ w }) => w));
  const wings = ([RIGHT, LEFT] as const).map((side) => {
    const name = side === RIGHT ? 'Right' : 'Left';
    const shoulder = form.surface(0.74, side * 1.15).position;
    addFolded(joint(`folded${name}`, trunk, side * (widest + 0.045), shoulder.y, shoulder.z + 0.04), side, design, rand);
    const wing = openWing(side, design, rand);
    wing.shoulder.visible = false;
    joint(`mount${name}`, trunk, shoulder.x * 0.85, shoulder.y, shoulder.z - 0.05).add(wing.shoulder);
    addLeg(joint(`leg${name}`, root, 0.17 * side, GOOSE_HIP, -0.02), joint, side, design, rand);
    return wing;
  }) as GoosePuppet['wings'];
  const grain = ownGrain(root);

  // Print must not jump about with the grain, so what is printed comes after it.
  addUniform(design, { trunk, neck: joints.neckLow, head, form }, rand);
  const papers = addSheets(root, joints, wings, design);
  const seat = new THREE.Group();
  seat.position.copy(form.surface(0.41, 0).position);
  trunk.add(seat);
  return { root, joints, wings, eyes, sheets: papers, seat, tailSpread, grain, height: at[0] + piece * 3 + design.head.high * 1.55 };
}

type MakeJoint = (name: GooseJoint, parent: THREE.Object3D, x: number, y: number, z: number) => THREE.Group;

function addBody(trunk: THREE.Object3D, form: Form, { colors }: GooseDesign, rand: Random): void {
  trunk.add(form.mesh(felt(colors.backDark), rand));
  const under = 1.45;
  trunk.add(shingle(form, {
    feather: plainFeather, length: 0.17, width: 0.125, along: [0.1, 0.97], around: [Math.PI - under, Math.PI + under], lift: 0.09,
    color: (_t, _a, r) => tint(colors.chest, colors.back, r() * 0.22, r),
  }, rand));
  trunk.add(shingle(form, {
    feather: plainFeather, length: 0.2, width: 0.15, along: [0.08, 0.97], around: [-Math.PI + under + 0.1, Math.PI - under - 0.1], lift: 0.08,
    // Breast in front, back behind. The rows of pale edges are what makes him look barred.
    color: (t, _a, r) => (t > 0.86 ? tint(colors.chest, colors.back, r() * 0.35, r) : r() < 0.3 ? tint(colors.edge, colors.back, r() * 0.5, r) : tint(colors.back, colors.backDark, r() * 0.6, r)),
  }, rand));
}

function addTail(tail: THREE.Object3D, { colors }: GooseDesign, rand: Random): (amount: number) => void {
  const quills = [0, -1, 1, -2, 2, -3, 3].map((place, i): Quill => ({
    at: new THREE.Vector3(place * 0.03, 0, i * 0.007), length: 0.36 * (1 - Math.abs(place) * 0.05), width: 0.13,
    open: place * 0.26, shut: place * 0.1, color: tint(i % 2 ? colors.back : colors.edge, colors.backDark, rand() * 0.4, rand),
  }));
  const { mesh, spread } = fan(quills, RIGHT, false);
  tail.add(mesh);
  return spread;
}

/** One rigid length of neck. Its ends are round, so it turns on the next one without a gap. */
function addNeckPiece(neck: THREE.Object3D, [low, high]: [number, number], { colors, neck: { piece }, uniform }: GooseDesign, rand: Random): void {
  const slice = (y: number, r: number) => ({ z: 0, y, w: r, h: r });
  const form = new Form([slice(-low * 0.75, low), slice(piece * 0.3, low * 0.97), slice(piece * 0.75, high * 1.02), slice(piece + high * 0.75, high)], 3);
  neck.add(form.mesh(felt(colors.neckDark), rand, { segments: 14, sides: 16, wobble: 0.003 }));
  neck.add(shingle(form, {
    feather: plainFeather, length: 0.12, width: 0.085, along: [0.12, 0.95], around: [0, Math.PI * 2], lift: 0.07,
    color: (_t, around, r) => {
      // The angle 0 is behind him here, because this form stands up.
      const behind = Math.min(around, Math.PI * 2 - around);
      return uniform === 'satchel' && behind < 0.75 ? tint(colors.neckDark, colors.neck, r() * 0.2, r) : tint(colors.neck, colors.neckDark, r() * 0.45, r);
    },
  }, rand));
}

/** Lying along his side: a flat felt piece with paper feathers, crossing its fellow over the tail. */
function addFolded(wing: THREE.Object3D, side: Side, { colors, body }: GooseDesign, rand: Random): void {
  const back = body[0].z - 0.42;
  const form = new Form([
    { z: back * 0.98, y: 0.02, w: 0.02, h: 0.05 },
    { z: back * 0.68, y: -0.05, w: 0.045, h: 0.14 },
    { z: back * 0.32, y: -0.1, w: 0.07, h: 0.22 },
    { z: 0.04, y: -0.07, w: 0.055, h: 0.17 },
  ], 4);
  wing.add(form.mesh(felt(colors.backDark), rand, { segments: 12, sides: 14, wobble: 0.002 }));
  const outer: [number, number] = side === RIGHT ? [0.05, Math.PI - 0.1] : [Math.PI + 0.1, Math.PI * 2 - 0.05];
  wing.add(
    shingle(form, {
      feather: plainFeather, length: 0.42, width: 0.12, along: [0.16, 0.44], around: [outer[0] + 0.25, outer[1] - 0.25], lift: 0.01,
      color: (_t, _a, r) => tint(colors.wing, colors.backDark, 0.35 + r() * 0.5, r),
    }, rand),
    shingle(form, {
      feather: plainFeather, length: 0.2, width: 0.13, along: [0.46, 0.96], around: outer, lift: 0.05,
      color: (t, _a, r) => (t < 0.56 || r() < 0.2 ? tint(colors.edge, colors.wing, r() * 0.4, r) : tint(colors.wing, colors.backDark, r() * 0.6, r)),
    }, rand),
  );
  const head = pin(0.03);
  const at = form.surface(0.86, side * Math.PI * 0.5);
  head.position.copy(at.position).addScaledVector(at.normal, 0.035);
  wing.add(head);
}

function addHead(head: THREE.Object3D, joint: MakeJoint, design: GooseDesign, rand: Random): GoosePuppet['eyes'] {
  const { colors, head: { wide, high, deep }, bill } = design;
  const skull = new THREE.Group();
  // The head turns about the top of the neck, so the skull sits above and ahead of it.
  skull.position.set(0, high * 0.55, deep * 0.3);
  head.add(skull);
  const form = new Form([
    { z: -deep, y: -0.02, w: wide * 0.85, h: high * 0.85 },
    { z: -deep * 0.3, y: 0.01, w: wide, h: high },
    { z: deep * 0.4, y: 0, w: wide * 0.92, h: high * 0.9 },
    { z: deep, y: -0.035, w: bill.wide * 1.15, h: bill.high * 1.1 },
  ], 2.6);
  skull.add(form.mesh(felt(colors.neck), rand, { segments: 16, sides: 18, wobble: 0.003 }));
  skull.add(shingle(form, {
    feather: plainFeather, length: 0.1, width: 0.075, along: [0.06, 0.9], around: [0, Math.PI * 2], lift: 0.06,
    color: (t, around, r) => {
      const under = Math.abs(around - Math.PI);
      if (design.uniform === 'hat') return under < 2.05 && t > 0.22 && t < 0.62 ? tint(colors.face, colors.chest, r() * 0.3, r) : tint(colors.neck, colors.neckDark, r() * 0.5, r);
      return under < 1.95 ? tint(colors.face, colors.neck, r() * 0.5, r) : tint(colors.neckDark, colors.neck, r() * 0.4, r);
    },
  }, rand));

  addBill(skull, joint, design);

  return ([RIGHT, LEFT] as const).map((side) => {
    const socket = new THREE.Group();
    // Geese look sideways, but he has to be able to look at the player too.
    const spot = form.surface(0.62, side * 1.05);
    socket.position.copy(spot.position).addScaledVector(spot.normal, 0.034);
    socket.rotation.set(-0.12, 0.88 * side, 0, 'YXZ');
    skull.add(socket);
    // Stuffing behind the eye, or from the front it is a card stuck to the side of him.
    const cheek = solid(new THREE.SphereGeometry(design.eye * 1.22, 16, 12), felt(eyeSkin(design)));
    cheek.scale.z = 0.62;
    cheek.position.z = -design.eye * 0.55;
    socket.add(cheek);
    const cards = {} as Record<GooseEye, THREE.Object3D>;
    for (const name of gooseEyes) {
      cards[name] = eyeCard(name, side, design);
      cards[name].visible = name === 'tired';
      socket.add(cards[name]);
    }
    const brow = joint(side === RIGHT ? 'browRight' : 'browLeft', socket, 0, design.eye * 0.94, 0.02);
    const bristles = Array.from({ length: 5 }, (_, i): Quill => ({
      at: new THREE.Vector3(side * (i - 1.6) * 0.026, 0, i * 0.003), length: 0.07 + i * 0.004, width: 0.04,
      open: 1.75 + i * 0.07, shut: 0, color: tint(design.uniform === 'hat' ? colors.face : colors.neckDark, colors.backDark, 0.15 + rand() * 0.35, rand),
    }));
    const tuft = fan(bristles, side, false).mesh;
    // Laid back along his head, or the far one sticks out like a loose card.
    tuft.rotation.set(-0.6, 0.6 * side, 0);
    brow.add(tuft);
    return cards;
  }) as GoosePuppet['eyes'];
}

function addBill(skull: THREE.Object3D, joint: MakeJoint, { colors, head: { deep, high }, bill }: GooseDesign): void {
  const start = deep * 0.86;
  const still = seeded(3);
  // Folded card: eight flat sides, deep where it meets the head and flat at the end.
  const wedge = (slices: { z: number; y: number; w: number; h: number }[]) => new Form(slices, 9).mesh(foldedCard(colors.bill), still, { segments: 7, sides: 8, wobble: 0 });
  const { long, wide, high: tall } = bill;
  const upper = wedge([
    { z: 0, y: 0, w: wide, h: tall },
    { z: long * 0.45, y: -tall * 0.35, w: wide * 0.86, h: tall * 0.55 },
    { z: long, y: -tall * 0.62, w: wide * 0.78, h: tall * 0.26 },
  ]);
  upper.position.set(0, -0.015, start);
  const nail = solid(new THREE.SphereGeometry(wide * 0.42, 10, 8), paper(colors.billTip));
  nail.scale.set(1, 0.5, 0.9);
  nail.position.set(0, -tall * 0.52, long * 0.95);
  upper.add(nail);
  for (const side of [RIGHT, LEFT]) {
    const nostril = disc(0.012, 0.01, paper(colors.billTip));
    nostril.scale.x = 1.7;
    nostril.position.set(wide * 0.72 * side, tall * 0.1, long * 0.42);
    nostril.rotation.set(-0.5, 1.15 * side, 0, 'YXZ');
    upper.add(nostril);
  }
  if (bill.knob) {
    const knob = solid(new THREE.SphereGeometry(wide * 0.75, 16, 12), felt(colors.bill));
    knob.position.set(0, tall * 0.95, 0.0);
    upper.add(knob);
  }
  const jaw = joint('jaw', skull, 0, -0.015 - tall * 0.62, start - 0.02);
  jaw.add(wedge([
    { z: 0, y: -0.01, w: wide * 0.86, h: tall * 0.3 },
    { z: long * 0.5, y: -0.016, w: wide * 0.74, h: tall * 0.24 },
    { z: long * 0.97, y: -0.012, w: wide * 0.62, h: tall * 0.16 },
  ]));
  skull.add(upper);
  joint('beakTip', skull, 0, -high * 0.1 - tall * 0.7, start + long * 0.86);
}

/** Lids, and the felt around the eyes. */
const eyeSkin = ({ colors, uniform }: GooseDesign): number => tint(uniform === 'hat' ? colors.neck : colors.face, colors.backDark, 0.3, () => 0.5).getHex();

function eyeCard(name: GooseEye, side: Side, design: GooseDesign): THREE.Group {
  const { colors, eye } = design;
  const group = new THREE.Group();
  const radius = eye * (name === 'wide' ? 1.2 : 1);
  const skin = eyeSkin(design);
  if (name === 'shut') {
    group.add(disc(radius, 0.02, felt(skin)));
    const line = solid(new THREE.TorusGeometry(radius * 0.7, 0.008, 5, 16, Math.PI), paper(colors.pupil));
    line.rotation.z = Math.PI;
    line.position.set(0, radius * 0.2, 0.014);
    group.add(line);
    return group;
  }
  // A bag under each eye. It has been a long watch.
  const bag = disc(radius * 1.12, 0.012, felt(skin));
  bag.position.set(0, -radius * 0.22, -0.004);
  group.add(bag, disc(radius, 0.02, paper(colors.eye)));
  const pupil = disc(radius * (name === 'wide' ? 0.42 : 0.56), 0.01, paper(colors.pupil));
  // Forward, or he would seem to look past everybody.
  pupil.position.set(-side * radius * 0.22, name === 'tired' ? -radius * 0.12 : 0, 0.014);
  const glint = disc(radius * 0.15, 0.005, paper(0xffffff));
  glint.position.set(pupil.position.x - radius * 0.14, pupil.position.y + radius * 0.2, 0.021);
  group.add(pupil, glint);
  if (name !== 'wide') {
    const cover = lid(radius * 1.12, name === 'tired' ? 0.42 : 0.3, skin);
    cover.position.z = 0.022;
    cover.rotation.z = (name === 'stern' ? 0.36 : -0.16) * side;
    group.add(cover);
  }
  return group;
}

function addLeg(leg: THREE.Object3D, joint: MakeJoint, side: Side, { colors }: GooseDesign, rand: Random): void {
  const thigh = new Form([
    { z: 0, y: -0.24, w: 0.055, h: 0.06 },
    { z: 0, y: -0.08, w: 0.11, h: 0.13 },
    { z: 0, y: 0.1, w: 0.13, h: 0.16 },
  ], 4);
  leg.add(thigh.mesh(felt(colors.chest), rand, { segments: 10, sides: 14 }));
  const skin = paper(colors.leg);
  leg.add(wire(new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -GOOSE_LEG, 0), 0.034, skin));
  const foot = joint(side === RIGHT ? 'footRight' : 'footLeft', leg, 0, -GOOSE_LEG, 0);
  // Toes of wire, with a web of paper between them.
  const web = plate([[0, -0.05], [0.05, 0.03], [0.14, 0.2], [0.07, 0.19], [0, 0.26], [-0.07, 0.19], [-0.14, 0.2], [-0.05, 0.03]], 0.014, skin);
  web.geometry.rotateX(Math.PI / 2);
  web.position.y = -0.022;
  foot.add(web);
  foot.rotation.order = 'YXZ';
  for (const [x, z] of [[0.14, 0.2], [0, 0.26], [-0.14, 0.2], [0, -0.07]]) foot.add(wire(new THREE.Vector3(0, -0.005, 0), new THREE.Vector3(x, -0.018, z), 0.018, skin));
}

function addSheets(root: THREE.Object3D, joints: GoosePuppet['joints'], wings: GoosePuppet['wings'], design: GooseDesign): GoosePuppet['sheets'] {
  const bill = form(0.34);
  // Nipped by its top edge, and hanging.
  bill.position.set(0, -0.2, 0);
  bill.rotation.x = -0.08;
  joints.beakTip.add(bill);
  const wing = form(0.34);
  wing.position.set(design.wing.hand * 0.55, -0.12, 0.13);
  wings[0].hand.add(wing);
  const ground = form(0.4);
  const stamped = stampedForm(0.4);
  for (const sheet of [ground, stamped]) {
    sheet.rotation.set(-Math.PI / 2, 0, 0.08);
    sheet.position.set(0.17, 0.014, 0.34);
    root.add(sheet);
  }
  const all = { bill, wing, ground, stamped };
  for (const sheet of Object.values(all)) sheet.visible = false;
  return all;
}
