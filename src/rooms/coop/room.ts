import * as THREE from 'three/webgpu';
import type { Sound } from '../../core/sound';
import { Flame, halo, litPaper } from '../../light/glow';
import { buildLantern, type Lantern } from '../../light/lantern';
import { palette } from '../../light/palette';
import { box, card, random, rod, uneven } from '../craft';
import { buildFarmView, type Farm } from '../yard/farmView';
import { buildDoor, type Door } from './door';
import { buildCrate, buildDoorknob, buildNest, buildNestBoxes, buildPail, buildRoosts, type Wobble } from './furniture';
import { layout } from './layout';
import { Reginald } from './reginald';

/** The coop: floor, two walls, furniture, one hanging lamp and fog. */
export interface Room {
  scene: THREE.Scene;
  /** The main lamp, the one light that casts shadows. */
  lamp: Flame;
  /** What the main lamp hangs from. */
  lampString: THREE.Object3D;
  lantern: Lantern;
  door: Door;
  farm: Farm;
  /** The light of the night. It casts no shadows. */
  moon: THREE.DirectionalLight;
  reginald: Reginald;
  /** The round things that rock when she leaves them, by name. */
  wobbles: Record<string, Wobble>;
  /** Corners of everything that must stay on screen. */
  corners: THREE.Vector3[];
}

const FLOOR = layout.floor;

/** Slightly uneven boards, like balsa glued down by hand. */
function boards(count: number, length: number, base: number, rand: () => number): THREE.Group {
  const group = new THREE.Group();
  const width = FLOOR / count;
  for (let i = 0; i < count; i++) {
    const board = box(width - 0.04, 0.12 + rand() * 0.025, length, uneven(base, rand, 0.09));
    board.position.x = -FLOOR / 2 + width * (i + 0.5);
    board.rotation.y = (rand() - 0.5) * 0.004;
    group.add(board);
  }
  return group;
}

/** Loose straw kicked out of the nest, as far as it rustles underfoot. */
function looseStraw(): THREE.InstancedMesh {
  const rand = random(67);
  const { at, radius } = layout.strewn[0];
  const count = 130;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.008, 0.018), card(palette.straw), count);
  const piece = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    // Thickest beside the nest.
    const away = layout.nest.radius + (radius - layout.nest.radius) * rand() ** 1.4;
    piece.position.set(at[0] + Math.cos(angle) * away, 0.082 + rand() * 0.02, at[1] + Math.sin(angle) * away);
    piece.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI, (rand() - 0.5) * 0.15);
    piece.scale.setScalar(0.5 + rand() * 0.8);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.receiveShadow = true;
  return mesh;
}

function straw(rand: () => number): THREE.InstancedMesh {
  const count = 420;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.008, 0.018), card(palette.straw), count);
  const piece = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    // More straw drifts into the back corner than lies in the middle.
    const corner = i % 2 === 0;
    const spread = corner ? 2.6 : FLOOR - 0.6;
    piece.position.set(
      -FLOOR / 2 + 0.3 + rand() ** (corner ? 2 : 1) * spread,
      0.082 + rand() * 0.02,
      -FLOOR / 2 + 0.3 + rand() ** (corner ? 2 : 1) * spread,
    );
    piece.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI, (rand() - 0.5) * 0.15);
    piece.scale.setScalar(0.5 + rand() * 0.8);
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
  }
  mesh.receiveShadow = true;
  return mesh;
}

/** A paper lantern on a string. Its own parts cast no shadow, so it can glow. */
function hangingLamp(): THREE.Group {
  const group = new THREE.Group();
  const tin = card(palette.tin);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 14, 6), tin);
  string.position.y = 7.35;
  string.name = 'string';
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 8), tin);
  cap.position.y = 0.33;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.07, 8), tin);
  foot.position.y = -0.27;
  const paper = litPaper(0.2, 0.46, 8);
  group.add(string, cap, paper, foot);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.018), tin);
    rib.position.set(Math.sin(angle) * 0.2, 0, Math.cos(angle) * 0.2);
    group.add(rib);
  }
  return group;
}

export function buildRoom(sound: Sound): Room {
  const rand = random(12);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.inkBlue);
  scene.fog = new THREE.Fog(palette.inkBlue, 12, 26);

  // The night around the room: blue, dim, and casting no shadows.
  scene.add(new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.1));
  const moon = new THREE.DirectionalLight(palette.moonBlue, 1.1);
  moon.position.set(5, 8, 8);
  scene.add(moon);

  // Snow outside the walls, fading into the fog.
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), card(palette.lilacSnow));
  snow.rotation.x = -Math.PI / 2;
  snow.position.set(0, -0.12, 20 + layout.door.position[2]);
  snow.receiveShadow = false;
  scene.add(snow);

  // Behind the back wall lies the farm.
  const farm = buildFarmView();
  farm.group.position.set(layout.door.position[0], 0, layout.door.position[2]);
  scene.add(farm.group);

  scene.add(boards(14, FLOOR, palette.balsa, rand), straw(rand), looseStraw());

  const back = boards(11, 0.18, palette.barnRed, rand);
  const side = boards(11, 0.18, palette.barnRed, rand);
  for (const wall of [back, side]) {
    for (const board of wall.children) {
      const height = 1.9 + rand() * 0.25;
      board.scale.y = height / 0.13;
      board.position.y = height / 2;
    }
  }
  // Leave a gap in the back wall for the door.
  const doorway = back.children.filter((board) => Math.abs(board.position.x - layout.door.position[0]) < layout.door.width / 2);
  back.remove(...doorway);
  const door = buildDoor(layout.door);
  scene.add(door.group);
  back.position.z = -FLOOR / 2 - 0.09;
  side.position.x = -FLOOR / 2 - 0.09;
  side.rotation.y = Math.PI / 2;
  scene.add(back, side);

  const post = card(palette.cardboard);
  for (const [x, z] of [[-4.05, -4.05], [4.05, -4.05], [-4.05, 4.05]] as const) {
    const corner = box(0.3, 2.5, 0.3, post);
    corner.position.set(x, 1.25, z);
    scene.add(corner);
  }

  scene.add(buildRoosts(layout.roosts), buildNestBoxes(layout.nestBoxes));
  const nest = buildNest(layout.nest);
  const { group: doorknob, knob } = buildDoorknob(layout.doorknob);
  scene.add(nest.group, doorknob, buildCrate(layout.crate), buildPail(layout.pail));

  const shade = hangingLamp();
  shade.position.set(...layout.lamp);
  const haze = halo(3.0, 0.42);
  shade.add(haze);
  scene.add(shade);

  // The one main lamp, and the only light that casts shadows.
  const light = new THREE.PointLight(palette.amber, 1, 10.5, 1.5);
  light.position.copy(shade.position);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.near = 0.1;
  light.shadow.bias = -0.002;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 4;
  scene.add(light);
  const lamp = new Flame(light, 26, haze);

  // Maude's lantern hangs from a peg. Only the peg belongs to the wall.
  const [x, y, z] = layout.lanternPeg;
  const peg = rod(0.34, 0.03, card(palette.paleWood));
  peg.position.set(x, y - 0.03, z + 0.15);
  peg.rotation.x = Math.PI / 2 - 0.12;
  scene.add(peg);
  const lantern = buildLantern({ position: [x, y + 0.02, z + 0.25], turn: 0.35 });
  scene.add(lantern.group, lantern.glow);

  const reginald = new Reginald(layout.reginald, sound);
  scene.add(reginald.group);

  const edge = FLOOR / 2 + 0.2;
  const corners = [
    new THREE.Vector3(edge, -0.1, edge),
    new THREE.Vector3(edge, 2.5, -edge),
    new THREE.Vector3(edge, -0.1, -edge),
    new THREE.Vector3(-edge, 2.5, -edge),
    new THREE.Vector3(-edge, 2.5, edge),
    new THREE.Vector3(-edge, -0.1, edge),
  ];
  return { scene, lamp, lampString: shade.getObjectByName('string')!, lantern, door, farm, moon, reginald, wobbles: { potato: nest.potato, doorknob: knob }, corners };
}
