import * as THREE from 'three/webgpu';
import {
  cutout, featherGeometry, featherPaper, felt, foldedCard, Form, paper, pin, seeded, shingle, solid, wire,
  type Random,
} from './craft';
import { henColors, type HenColors, type MaudeDesign } from './designs';

/** Every place two pieces are pinned together. Turning a joint moves the piece rigidly. */
export const jointNames = [
  'body', 'neck', 'head', 'jaw', 'comb', 'wattleRight', 'wattleLeft', 'lidRight', 'lidLeft',
  'wingRight', 'wingLeft', 'tail',
  'hipRight', 'hipLeft', 'ankleRight', 'ankleLeft', 'footRight', 'footLeft',
  /** Where a carried thing hangs. */
  'beakTip',
] as const;
export type JointName = (typeof jointNames)[number];

export interface Puppet {
  root: THREE.Group;
  joints: Record<JointName, THREE.Object3D>;
  /** Closed eye cards, one a side. Showing them is a blink. */
  shutEyes: THREE.Object3D[];
}

const RIGHT = 1;
const LEFT = -1;
type Side = typeof RIGHT | typeof LEFT;

function tint(from: number, to: number, amount: number, rand: Random): THREE.Color {
  const color = new THREE.Color(from).lerp(new THREE.Color(to), THREE.MathUtils.clamp(amount, 0, 1));
  return color.offsetHSL((rand() - 0.5) * 0.012, 0, (rand() - 0.5) * 0.05);
}

/** Builds one hen, Maude or an Auntie. She faces +z, stands on y = 0 and holds a neutral pose. */
export function buildMaude(design: MaudeDesign): Puppet {
  const rand = seeded(41);
  const root = new THREE.Group();
  root.name = 'maude';
  const joints = {} as Record<JointName, THREE.Object3D>;

  function joint(name: JointName, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, z);
    // Yaw first, then pitch, then roll, which is how a hand turns a piece.
    group.rotation.order = 'YXZ';
    parent.add(group);
    joints[name] = group;
    return group;
  }

  const body = joint('body', root, 0, 0, 0);
  addBody(design, body, rand);
  addTail(design, joint('tail', body, 0, design.tail.at[1], design.tail.at[0]), rand);

  const neck = joint('neck', body, 0, design.neck.at[1], design.neck.at[0]);
  addNeck(design, neck, rand);
  const head = joint('head', neck, 0, design.head.at[1], design.head.at[0]);
  head.scale.setScalar(design.head.size);
  head.rotation.x = design.head.pitch;
  const shutEyes = addHead(design, head, joint, rand);

  for (const side of [RIGHT, LEFT] as const) {
    const [x, y, z] = design.wing.at;
    addWing(design, joint(side === RIGHT ? 'wingRight' : 'wingLeft', body, x * side, y, z), side, rand);
    addLeg(design, root, side, joint, rand);
  }
  return { root, joints, shutEyes };
}

/** A hen 1 unit tall to the top of her comb, which is the size every room is built for. */
export function buildMaudeForRoom(design: MaudeDesign): Puppet {
  const puppet = buildMaude(design);
  puppet.root.updateMatrixWorld(true);
  puppet.root.scale.setScalar(1 / new THREE.Box3().setFromObject(puppet.joints.comb, true).max.y);
  return puppet;
}

type MakeJoint = (name: JointName, parent: THREE.Object3D, x: number, y: number, z: number) => THREE.Object3D;

function addBody(design: MaudeDesign, body: THREE.Object3D, rand: Random): void {
  const colors = design.colors ?? henColors;
  const form = new Form(design.body);
  // Chestnut above, paler underneath, as on the real hen.
  const shade = (_along: number, around: number, r: Random) =>
    speckled(colors, tint(colors.chestnut, colors.belly, (0.25 - Math.cos(around)) * 0.8, r), r);

  if (design.skin === 'feathers') {
    body.add(form.mesh(felt(colors.chestnut), rand));
    body.add(shingle(form, { ...design.feather, along: [0.03, design.chest ?? 0.95], around: [0, Math.PI * 2], lift: 0.1, color: shade }, rand));
  } else if (design.skin === 'card') {
    body.add(form.mesh(foldedCard(colors.chestnut), rand, { segments: 7, sides: 9, wobble: 0.012 }));
    // A bib of feathers down the chest, so the folds do not look unfinished.
    body.add(shingle(form, {
      ...design.feather, along: [0.62, 0.95], around: [Math.PI * 0.62, Math.PI * 1.38], lift: 0.12,
      color: (_t, _a, r) => tint(colors.chestnut, colors.neck, 0.3 + r() * 0.3, r),
    }, rand));
  } else {
    body.add(form.mesh(felt(colors.chestnut), rand, { wobble: 0.009 }));
    body.add(stitches(form, 0.98, 34, colors), stitches(form, Math.PI * 2 - 0.98, 34, colors));
    // Loose fluff at the back end.
    body.add(shingle(form, { ...design.feather, along: [0.03, 0.2], around: [0, Math.PI * 2], lift: 0.3, color: shade }, rand));
  }
}

/** Every so often a feather of the speckle's colour instead. */
function speckled({ speckle }: HenColors, usual: THREE.Color, rand: Random): THREE.Color {
  return speckle && rand() < speckle.share ? new THREE.Color(speckle.color) : usual;
}

/** Hand stitches across a seam that runs the length of a form. */
function stitches(form: Form, around: number, count: number, colors: HenColors): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.008, 0.05, 2, 6), paper(colors.thread), count);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const { position, normal, back } = form.surface(0.08 + (0.86 * i) / count, around);
    const across = back.clone().cross(normal).addScaledVector(back, i % 2 ? 0.35 : 0.15).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(up, across);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(position.addScaledVector(normal, 0.003), turn, new THREE.Vector3(1, 1, 1)));
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addNeck(design: MaudeDesign, neck: THREE.Object3D, rand: Random): void {
  const colors = design.colors ?? henColors;
  const form = new Form(design.neck.slices, 12);
  neck.add(form.mesh(felt(colors.neck), rand));
  const { length, width } = design.feather;
  neck.add(shingle(form, {
    // Neck feathers are long and narrow.
    length: length * (design.neck.ruff ? 1.15 : 1.2),
    width: width * (design.neck.ruff ? 0.8 : 0.62),
    along: [design.neck.ruff ? 0.12 : 0.05, 0.84],
    around: [0, Math.PI * 2],
    lift: design.neck.ruff ? 0.56 : 0.1,
    color: (along, _around, r) => speckled(colors, tint(colors.chestnut, colors.neck, 0.45 + along, r), r),
  }, rand));
}

function addHead(design: MaudeDesign, head: THREE.Object3D, joint: MakeJoint, rand: Random): THREE.Object3D[] {
  const colors = design.colors ?? henColors;
  const shutEyes: THREE.Object3D[] = [];
  const { eye, beak, lids } = design;
  const skull = new Form([
    { z: -0.13, y: 0, w: 0.1, h: 0.1 },
    { z: -0.04, y: 0.02, w: 0.125, h: 0.13 },
    { z: 0.05, y: 0.015, w: 0.115, h: 0.12 },
    { z: 0.14, y: -0.01, w: 0.07, h: 0.075 },
  ], 4);
  head.add(skull.mesh(felt(colors.neck), rand, { wobble: 0.003 }));

  const red = felt(colors.red);
  const comb = joint('comb', head, 0, 0.115, 0.005);
  comb.rotation.set(0, design.comb.twist, design.comb.lean);
  comb.add(cutout(design.comb.points, 0.045, red));

  for (const [i, side] of ([RIGHT, LEFT] as const).entries()) {
    const face = new THREE.Group();
    face.position.set(eye.at[0] * side, eye.at[1], eye.at[2]);
    face.rotation.y = (Math.PI / 2 - eye.turn) * side;
    head.add(face);
    const r = eye.radius;

    // A red felt cheek, then the eye cards stacked on top of it.
    const cheek = solid(new THREE.SphereGeometry(r * 1.5, 20, 14), red);
    cheek.scale.set(1, 1.12, 0.62);
    cheek.position.set(0, -r * 0.22, -r * 0.62);
    const white = disc(r, 0.012, paper(colors.eye));
    white.position.z = r * 0.3;
    const pupil = disc(r * eye.pupil, 0.008, paper(colors.pupil));
    // "Forward" on the card is toward the beak, which is a different way on each side.
    pupil.position.set(-side * r * eye.look[0], r * eye.look[1], r * 0.3 + 0.01);
    const glint = disc(r * 0.13, 0.004, paper(0xffffff));
    glint.position.set(pupil.position.x - r * 0.14, pupil.position.y + r * 0.18, r * 0.3 + 0.016);
    face.add(cheek, white, pupil, glint);

    const lid = joint(side === RIGHT ? 'lidRight' : 'lidLeft', face, 0, 0, r * 0.3 + 0.017);
    lid.rotation.z = lids[i].scowl * side;
    lid.add(lidCard(r * 1.12, lids[i].cover, colors.neck));
    const shut = lidCard(r * 1.1, 0.92, colors.neck);
    shut.position.z = -0.004;
    shut.visible = false;
    lid.add(shut);
    shutEyes.push(shut);
  }

  const horn = foldedCard(colors.beak);
  const upper = beakHalf(beak.length, beak.width, horn);
  upper.position.set(0, -0.012, 0.13);
  upper.rotation.x = beak.droop;
  const jaw = joint('jaw', head, 0, -0.03, 0.12);
  jaw.rotation.x = beak.droop + 0.16;
  const lower = beakHalf(beak.length * 0.72, beak.width * 0.78, foldedCard(colors.beakTip));
  lower.scale.y = 0.5;
  jaw.add(lower);
  head.add(upper);
  joint('beakTip', head, 0, -0.012 - Math.sin(beak.droop) * beak.length, 0.13 + Math.cos(beak.droop) * beak.length);

  const w = design.wattle;
  for (const side of [RIGHT, LEFT] as const) {
    const wattle = joint(side === RIGHT ? 'wattleRight' : 'wattleLeft', head, 0.036 * side, -0.055, 0.115);
    wattle.rotation.set(0.05, 0.35 * side, 0.12 * side);
    wattle.add(cutout([[0, 0.02], [0.035 * w, -0.05 * w], [0.03 * w, -0.11 * w], [0, -0.13 * w], [-0.035 * w, -0.1 * w], [-0.03 * w, -0.04 * w]], 0.026, red));
  }
  return shutEyes;
}

function disc(radius: number, thickness: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 24);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, material);
}

/** The top part of a circle, cut straight across. A straight edge is what makes her look stubborn. */
function lidCard(radius: number, cover: number, color: number): THREE.Mesh {
  const start = Math.asin(1 - 2 * cover);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, start, Math.PI - start, false);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 20 });
  return solid(geometry, felt(color));
}

/** A folded paper cone, wide end at the origin, pointing along +z. */
function beakHalf(length: number, width: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.ConeGeometry(width, length, 4);
  geometry.rotateY(Math.PI / 4 + Math.PI / 4);
  geometry.translate(0, length / 2, 0);
  geometry.rotateX(Math.PI / 2);
  return solid(geometry, material);
}

function addWing(design: MaudeDesign, wing: THREE.Object3D, side: Side, rand: Random): void {
  const colors = design.colors ?? henColors;
  const { length, height, droop, splay } = design.wing;
  wing.rotation.set(-droop, splay * side, 0);
  // Slices run from the wing tip forward to the shoulder.
  const form = new Form([
    { z: -length * 0.78, y: 0.02, w: 0.02, h: height * 0.45 },
    { z: -length * 0.5, y: -0.03, w: 0.045, h: height * 0.86 },
    { z: -length * 0.15, y: -0.04, w: 0.055, h: height },
    { z: length * 0.12, y: 0, w: 0.04, h: height * 0.7 },
  ], 4);
  wing.add(form.mesh(design.skin === 'card' ? foldedCard(colors.chestnut) : felt(colors.chestnut), rand, { segments: 12, sides: 14, wobble: 0.002 }));
  const outer: [number, number] = side === RIGHT ? [0.12, Math.PI - 0.12] : [Math.PI + 0.12, Math.PI * 2 - 0.12];

  // The long feathers keep clear of the wing's thin edge, where they would stick up.
  const inset: [number, number] = [outer[0] + 0.5, outer[1] - 0.4];
  // Long flight feathers at the back edge, then shorter rows over them.
  const flight = shingle(form, {
    length: length * 0.42, width: height * 0.42, along: [0.14, 0.42], around: inset, lift: 0.02,
    color: (_t, _a, r) => tint(colors.chestnut, colors.belly, 0.3 + r() * 0.4, r),
  }, rand);
  const coverts = shingle(form, {
    length: length * 0.2, width: height * 0.44, along: [0.34, 0.95], around: outer, lift: 0.05,
    color: (_t, _a, r) => (r() < 0.07 ? new THREE.Color(colors.white) : speckled(colors, tint(colors.chestnut, colors.neck, 0.25 + r() * 0.35, r), r)),
  }, rand);
  wing.add(flight, coverts);

  // Maude's one white streak, low on the wing. Nobody else has it.
  if (!design.colors) wing.add(whiteStreak(form, side, length));

  const head = pin(0.026);
  const shoulder = form.surface(0.86, side * Math.PI * 0.5);
  head.position.copy(shoulder.position).addScaledVector(shoulder.normal, 0.022);
  wing.add(head);
}

function whiteStreak(form: Form, side: Side, length: number): THREE.Mesh {
  const streak = new THREE.Mesh(featherGeometry(), featherPaper());
  streak.material.color.set(henColors.white);
  const spot = form.surface(0.6, side * Math.PI * 0.74);
  const across = spot.back.clone().cross(spot.normal).normalize();
  streak.matrixAutoUpdate = false;
  streak.matrix
    .makeBasis(across.multiplyScalar(0.05), spot.back.clone().addScaledVector(spot.normal, 0.05).multiplyScalar(length * 0.38), spot.normal.clone().multiplyScalar(0.05))
    .setPosition(spot.position.addScaledVector(spot.normal, 0.036));
  streak.castShadow = streak.receiveShadow = true;
  return streak;
}

function addTail(design: MaudeDesign, tail: THREE.Object3D, rand: Random): void {
  const colors = design.colors ?? henColors;
  const { count, length, width, raise, fan } = design.tail;
  const material = featherPaper();
  // The feather is tinted through its own colours, so that only the tip is pale.
  const geometry = featherGeometry({ color: new THREE.Color(colors.tailTip), from: 0.72 });
  const tints = geometry.getAttribute('color');
  const chestnut = new THREE.Color(colors.chestnut);
  const pale = new THREE.Color(colors.tailTip);
  for (let i = 0; i < tints.count; i++) {
    const s = geometry.getAttribute('position').getY(i);
    const mix = new THREE.Color().copy(chestnut).lerp(pale, THREE.MathUtils.smoothstep(s, 0.7, 0.9));
    const shade = i % 5 === 2 ? 0.75 : 1;
    tints.setXYZ(i, mix.r * shade, mix.g * shade, mix.b * shade);
  }
  // Two leaning stacks, like a tent, which is how a hen really holds her tail.
  for (const side of [RIGHT, LEFT] as const) {
    for (let i = 0; i < count; i++) {
      const spread = i / (count - 1);
      const feather = solid(geometry, material);
      const angle = raise + (0.35 - spread) * fan * 1.6 + (rand() - 0.5) * 0.06;
      const direction = new THREE.Vector3(side * (0.06 + spread * 0.3), Math.sin(angle), -Math.cos(angle)).normalize();
      const facing = new THREE.Vector3(side, 0.35, 0).addScaledVector(direction, -direction.x * side - direction.y * 0.35).normalize();
      const across = direction.clone().cross(facing);
      const size = length * (1 - spread * 0.28) * (0.95 + rand() * 0.1);
      feather.matrixAutoUpdate = false;
      feather.matrix
        .makeBasis(across.multiplyScalar(width), direction.multiplyScalar(size), facing.multiplyScalar(width))
        .setPosition(side * (0.02 + spread * 0.045), -spread * 0.05, 0.06);
      tail.add(feather);
    }
    const head = pin(0.022);
    head.position.set(side * 0.1, 0.02, 0.02);
    tail.add(head);
  }
}

function addLeg(design: MaudeDesign, root: THREE.Object3D, side: Side, joint: MakeJoint, rand: Random): void {
  const colors = design.colors ?? henColors;
  const { at: [x, y, z], thigh, foot: size, toesOut } = design.leg;
  const right = side === RIGHT;
  const hip = joint(right ? 'hipRight' : 'hipLeft', root, x * side, y, z);
  const drumstick = new Form([
    { z: -0.01, y: -thigh - 0.02, w: 0.045, h: 0.045 },
    { z: 0, y: -thigh * 0.4, w: 0.085, h: 0.09 },
    { z: 0, y: 0.08, w: 0.11, h: 0.12 },
  ], 6);
  hip.add(drumstick.mesh(felt(colors.belly), rand, { segments: 10, sides: 14 }));

  const legWire = paper(colors.leg);
  const ankle = joint(right ? 'ankleRight' : 'ankleLeft', hip, 0, -thigh, -0.01);
  const shank = y - thigh - 0.026;
  const radius = 0.024;
  ankle.add(wire(new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(0, -shank, 0.01), radius, legWire));
  // Paper tape wound round the wire.
  for (let i = 1; i < shank / 0.045; i++) {
    const band = solid(new THREE.TorusGeometry(radius, 0.006, 5, 12), legWire);
    band.rotation.set(Math.PI / 2 + 0.15, 0, 0);
    band.position.set(0, -i * 0.045, 0.01 * (i * 0.045 / shank));
    ankle.add(band);
  }

  const foot = joint(right ? 'footRight' : 'footLeft', ankle, 0, -shank, 0.01);
  foot.rotation.y = toesOut * side;
  const claw = paper(colors.beakTip);
  for (const [angle, reach] of [[-0.55, 0.15], [0, 0.18], [0.55, 0.15], [Math.PI, 0.09]] as const) {
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const knuckle = out.clone().multiplyScalar(reach * 0.5 * size).setY(0.012);
    const tip = out.clone().multiplyScalar(reach * size).setY(-0.005);
    foot.add(wire(new THREE.Vector3(), knuckle, 0.02, legWire), wire(knuckle, tip, 0.017, legWire));
    foot.add(wire(tip, out.clone().multiplyScalar((reach + 0.03) * size).setY(-0.014), 0.009, claw));
  }
}
