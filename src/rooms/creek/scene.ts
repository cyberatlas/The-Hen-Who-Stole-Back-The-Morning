import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { box, card, rod } from '../craft';
import { sticks } from '../stubble/field';
import { softShadow } from '../yard/tracks';
import { boat, ICE, lands, perches, reeds, SIDES, SNOW, under, type Edges } from './layout';

/** The creek in plain shapes. The Colonel, the willow and the houses are to be made properly later. */

/** How far a spot is inside a piece of land. Below zero it is out on the ice. */
function within({ minX, maxX, minZ, maxZ }: Edges, x: number, z: number): number {
  const [dx, dz] = [Math.max(minX - x, x - maxX), Math.max(minZ - z, z - maxZ)];
  return -(dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
}

const wander = (x: number, z: number) => 0.5 * Math.sin(x * 2.3 + z * 1.1) + 0.5 * Math.sin(z * 2.9 - x * 0.8);

/** Torn cotton: a flat top, a soft edge, and higher along both sides of the picture. */
function snowAt(x: number, z: number): number {
  const deep = Math.max(...lands.map(({ edges }) => within(edges, x, z)));
  const land = THREE.MathUtils.lerp(-0.16, SNOW - 0.005, THREE.MathUtils.smoothstep(deep + 0.05 * wander(x * 2, z * 2), -0.26, 0.06));
  const side = Math.abs(x) - SIDES + 0.25 * wander(x, z * 0.7);
  return Math.max(land, side < -0.4 ? -1 : -0.16 + 0.75 * THREE.MathUtils.smoothstep(side, -0.3, 1.6));
}

function snow(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(26, 36, 220, 300).rotateX(-Math.PI / 2).translate(0, 0, -12);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setY(i, snowAt(at.getX(i), at.getZ(i)));
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, card(palette.farSnow));
  mesh.receiveShadow = true;
  return mesh;
}

/** Blue card under plastic wrap. In the middle the card is dark, and one can look down. */
function ice(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(14, 24, 160, 260).rotateX(-Math.PI / 2).translate(0, ICE, -12);
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const [deep, pale, clear, color] = [new THREE.Color(0x4a6cb4), new THREE.Color(0xa6c0ee), new THREE.Color(0x26408a), new THREE.Color()];
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const crumple = Math.abs(Math.sin(x * 2.1 + z * 1.7 + Math.sin(z * 1.9 + x * 0.6) * 1.5)) * Math.abs(Math.sin(z * 2.6 - x * 1.5 + Math.sin(x * 1.7)));
    const looksDown = 1 - THREE.MathUtils.smoothstep(Math.hypot((x - under.x) * 0.75, z - under.z) + 0.2 * wander(x, z), 1.2, 2.2);
    at.setY(i, ICE + (crumple - 0.6) * 0.03 * (1 - looksDown));
    color.lerpColors(deep, pale, THREE.MathUtils.clamp(0.15 + crumple * 0.5, 0, 1)).lerp(clear, looksDown).toArray(colors, i * 3);
  }
  shape.computeVertexNormals();
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const wrap = card(0xffffff);
  wrap.vertexColors = true;
  wrap.roughness = 0.24;
  const mesh = new THREE.Mesh(shape, wrap);
  mesh.receiveShadow = true;
  return mesh;
}

/** The lantern somebody dropped, seen through the ice: cut flat, with a small light that nobody has put out. */
function drowned(): THREE.Group {
  const group = new THREE.Group();
  const cut = (shape: THREE.BufferGeometry, color: number, y: number) => {
    const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, fog: false }));
    mesh.position.y = y;
    group.add(mesh);
  };
  const plate = (points: [number, number][]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
  const tin = 0x56609c;
  cut(new THREE.TorusGeometry(0.24, 0.022, 6, 20, Math.PI).scale(1, 1.3, 0.1).translate(0, 0.32, 0), tin, 0.002);
  cut(plate([[-0.21, -0.2], [0.21, -0.2], [0.2, 0.24], [-0.2, 0.24]]), 0x9c5a48, 0.003);
  cut(new THREE.CircleGeometry(0.1, 16).scale(0.8, 1.25, 1).translate(0, 0.01, 0), 0xffa070, 0.005);
  cut(plate([[-0.29, 0.2], [0.29, 0.2], [0.13, 0.36], [-0.13, 0.36]]), tin, 0.006);
  cut(plate([[-0.28, -0.32], [0.28, -0.32], [0.25, -0.18], [-0.25, -0.18]]), tin, 0.006);
  for (const x of [-0.19, 0, 0.19]) cut(plate([[x - 0.012, -0.2], [x + 0.012, -0.2], [x + 0.012, 0.22], [x - 0.012, 0.22]]), tin, 0.007);
  const { map, color, blending } = halo(1, 1).material;
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color, blending, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  patch.position.y = 0.02;
  group.add(patch);
  // On its side, as it settled.
  group.rotation.y = 0.45;
  group.scale.setScalar(1.5);
  group.position.set(under.x, ICE + 0.012, under.z);
  return group;
}

const perchNamed = (name: string) => perches.find((one) => one.name === name)!;

function shaded(group: THREE.Group, x: number, z: number, size: number, y = SNOW): THREE.Group {
  const shadow = softShadow();
  shadow.position.set(x, y + 0.02, z);
  shadow.scale.setScalar(size);
  group.add(shadow);
  return group;
}

/** A stick from one place to another. */
function limb(from: THREE.Vector3, to: THREE.Vector3, thick: number, material: THREE.Material): THREE.Mesh {
  const way = to.clone().sub(from);
  const piece = rod(way.length(), thick, material);
  piece.position.copy(from).addScaledVector(way, 0.5);
  piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  return piece;
}

/** It leans out over the ice, so its trunk is a stair. */
function willow(): THREE.Group {
  const group = new THREE.Group();
  const bark = card(palette.farBark);
  const steps = ['willow knee', 'willow bough', 'willow fork'].map(perchNamed);
  const at = steps.map(({ x, z, height }) => new THREE.Vector3(x, SNOW + height - 0.13, z));
  const line = [new THREE.Vector3(-3.5, 0, 0.75), ...at, new THREE.Vector3(-1.0, 2.0, -3.1)];
  for (let i = 0; i + 1 < line.length; i++) group.add(limb(line[i], line[i + 1], 0.17 - i * 0.022, bark));
  // Somewhere flat to stand at each bend: a slice of cork.
  steps.forEach(({ x, z, height, solid }) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.1, 9), card(palette.cardboard));
    pad.position.set(x, SNOW + height - 0.05, z);
    pad.castShadow = pad.receiveShadow = true;
    group.add(pad);
    shaded(group, x, z, solid.kind === 'circle' ? solid.radius : 0.3, z < -2.3 ? ICE : SNOW);
  });
  const rand = seeded(311);
  const top = line[4];
  // Strips of paper for the hanging twigs, on the far side of where she stands.
  for (let i = 0; i < 16; i++) {
    const from = line[3].clone().lerp(top, 0.35 + rand() * 0.65);
    const out = new THREE.Vector3((rand() - 0.5) * 1.2, 0.15 + rand() * 0.25, -rand() * 0.8).add(from);
    group.add(limb(from, out, 0.022, bark), limb(out, out.clone().add(new THREE.Vector3((rand() - 0.5) * 0.15, -0.5 - rand() * 0.6, 0)), 0.012, bark));
  }
  return group;
}

/** Where a muskrat lives: sticks and reeds, heaped up in two steps. */
function lodge(): THREE.Group {
  const group = new THREE.Group();
  const [low, high] = [perchNamed('lodge sticks'), perchNamed('lodge top')];
  const rand = seeded(97);
  for (const { x, z, height } of [low, high]) {
    const heap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, height - 0.03, 9), card(palette.bark));
    heap.position.set(x, SNOW + height / 2 - 0.02, z);
    heap.castShadow = heap.receiveShadow = true;
    group.add(heap);
    const spots = Array.from({ length: 110 }, () => {
      const way = rand() * Math.PI * 2;
      const out = 0.6 + rand() * 0.14;
      return { x: x + Math.sin(way) * out, z: z + Math.cos(way) * out, tall: height * (0.5 + rand() * 0.55), lean: -0.22 - rand() * 0.14, way: way + (rand() - 0.5) * 1.2 };
    });
    const loose = sticks(spots, 0.034, palette.farBark);
    loose.position.y = SNOW;
    group.add(loose);
    shaded(group, x, z, 0.9);
  }
  return group;
}

function duckHouse(): THREE.Group {
  const group = new THREE.Group();
  const [step, roof] = [perchNamed('duck house step'), perchNamed('duck house roof')];
  const crate = box(0.66, step.height, 0.6, card(palette.balsa));
  crate.position.set(step.x, SNOW + step.height / 2, step.z);
  crate.rotation.y = 0.12;
  const walls = box(0.95, roof.height - 0.16, 0.8, card(palette.farRed));
  walls.position.set(roof.x, SNOW + (roof.height - 0.16) / 2, roof.z);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), card(palette.shade));
  door.position.set(roof.x + 0.12, SNOW + 0.45, roof.z + 0.412);
  const slab = box(1.2, 0.09, 1.02, card(palette.farRoof));
  slab.position.set(roof.x, SNOW + roof.height - 0.115, roof.z);
  const cap = box(1.12, 0.07, 0.94, card(palette.farSnow));
  cap.position.set(roof.x, SNOW + roof.height - 0.035, roof.z);
  group.add(crate, walls, door, slab, cap);
  shaded(group, step.x, step.z, 0.5);
  return shaded(group, roof.x, roof.z, 0.9);
}

/** Frozen in and full of snow. */
function rowingBoat(): THREE.Group {
  const group = new THREE.Group();
  const { long, wide } = boat;
  const plan = (grow: number) => {
    const [w, l] = [(wide / 2) * grow, long / 2 - (1 - grow) * 0.4];
    return new THREE.Shape([[-w * 0.7, l], [w * 0.7, l], [w, l * 0.5], [w, -l * 0.5], [w * 0.5, -l * 0.9], [0, -l], [-w * 0.5, -l * 0.9], [-w, -l * 0.5], [-w, l * 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  };
  const cut = (shape: THREE.Shape, depth: number, color: number, y: number) => {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2), card(color));
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  cut(plan(1), 0.32, palette.truckTeal, -0.02);
  cut(plan(1.06), 0.05, palette.farWood, 0.28);
  cut(plan(0.84), 0.03, palette.farSnow, 0.315);
  const seat = box(wide * 0.95, 0.05, 0.22, card(palette.farWood));
  seat.position.set(0, 0.36, 0.2);
  group.add(seat);
  group.position.set(boat.x, ICE, boat.z);
  group.rotation.y = boat.turn;
  shaded(group, 0, 0.5, 0.75, ICE);
  return shaded(group, 0, -0.5, 0.75, ICE);
}

function reedBeds(): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(53);
  const spots: Parameters<typeof sticks>[0] = [];
  const grow = (x: number, z: number, spread: number, count: number, y = 0) => {
    for (let i = 0; i < count; i++) {
      const [way, out] = [rand() * Math.PI * 2, Math.sqrt(rand()) * spread];
      spots.push({ x: x + Math.sin(way) * out, z: z + Math.cos(way) * out, tall: 0.5 + rand() * 0.55 + y, lean: rand() * 0.22, way: rand() * Math.PI * 2 });
    }
  };
  for (const { x, z, radius } of reeds) grow(x, z, radius, 34);
  for (let z = 0; z > -25; z -= 1.3) for (const side of [-1, 1]) grow(side * (SIDES + 0.5 + rand() * 0.8), z + rand(), 0.5, 5, 0.5);
  for (let x = -5; x < 5.5; x += 0.8) grow(x, -25.6, 0.5, 6, 0.4);
  group.add(sticks(spots, 0.017, palette.straw));
  const heads = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.036, 0.13, 3, 7), card(palette.bark), Math.floor(spots.length / 2));
  const one = new THREE.Object3D();
  for (let i = 0; i < heads.count; i++) {
    const { x, z, tall, lean, way } = spots[i * 2];
    one.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(way), 0, -Math.sin(way)), lean);
    one.position.set(0, tall - 0.02, 0).applyQuaternion(one.quaternion).add(new THREE.Vector3(x, 0, z));
    one.updateMatrix();
    heads.setMatrixAt(i, one.matrix);
  }
  heads.frustumCulled = false;
  group.add(heads);
  return group;
}

export function buildCreekScene(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.nightHaze);
  scene.fog = new THREE.Fog(palette.nightHaze, 12, 34);
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 0.9));
  const moon = new THREE.DirectionalLight(palette.moonBlue, 0.85);
  moon.position.set(5, 8, 8);
  scene.add(moon, snow(), ice(), drowned(), willow(), lodge(), duckHouse(), rowingBoat(), reedBeds());
  return scene;
}
