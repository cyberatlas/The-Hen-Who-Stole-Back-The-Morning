import * as THREE from 'three/webgpu';
import { Prop } from '../puppet/prop';
import { card, rod } from '../rooms/craft';
import { Flame, halo, litPaper } from './glow';
import { palette } from './palette';

export interface Lantern {
  /**
   * Its origin is the top of the handle, the point that hangs on a hook or sits in
   * a beak. The base is `LANTERN_HEIGHT` below.
   */
  group: THREE.Group;
  /** The light and its haze. Goes into the scene beside the group, so it can glide while the tin steps. */
  glow: THREE.Group;
  flame: Flame;
  /** What Maude carries. */
  prop: Prop;
}

/** From the top of the handle to the base. Under half a hen. */
export const LANTERN_HEIGHT = 0.5;
/** From the base up to the flame. */
const FLAME_HEIGHT = 0.155;

/**
 * Maude's lantern. It belongs to no room, so it can be carried between them.
 * `hook` is where the top of its handle starts out.
 */
export function buildLantern(hook: { position: [number, number, number]; turn: number }): Lantern {
  const group = new THREE.Group();
  group.position.set(...hook.position);
  group.rotation.y = hook.turn;
  const tin = card(palette.lanternTin);
  // Parts are measured up from the base. They cast no shadow, as the flame is inside.
  const body = new THREE.Group();
  body.position.y = -LANTERN_HEIGHT;
  group.add(body);

  const add = (mesh: THREE.Mesh, y: number) => {
    mesh.position.y = y;
    mesh.castShadow = false;
    body.add(mesh);
    return mesh;
  };
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.06, 10), tin), 0.03);
  add(litPaper(0.092, 0.19, 10), FLAME_HEIGHT);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.135, 0.06, 10), tin), 0.28);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.045, 10), tin), 0.33);

  for (let i = 0; i < 4; i++) {
    const angle = ((i + 0.5) / 4) * Math.PI * 2;
    const wire = add(rod(0.2, 0.008, tin), FLAME_HEIGHT);
    wire.position.x = Math.sin(angle) * 0.108;
    wire.position.z = Math.cos(angle) * 0.108;
  }

  // A wire handle, from the shoulders up over the top.
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.009, 6, 20, Math.PI), tin);
  handle.scale.y = 1.8;
  add(handle, 0.285);

  body.add(luggageTag());

  const glow = new THREE.Group();
  const haze = halo(1.5, 0.5);
  glow.add(haze);

  // A simple glow: only the room's main lamp casts shadows.
  const light = new THREE.PointLight(palette.amber, 1, 3.6, 1.6);
  glow.add(light);

  const prop = new Prop({
    name: 'lantern',
    group,
    glow: { object: glow, below: LANTERN_HEIGHT - FLAME_HEIGHT },
    height: LANTERN_HEIGHT,
    radius: 0.15,
  });
  return { group, glow, flame: new Flame(light, 2.6, haze), prop };
}

/** A spot on the wire handle, on its right shoulder. */
const HANDLE_KNOT = new THREE.Vector3(0.079, 0.435, 0);

/** A paper tag tied to the handle with yarn: a cut-out hen's head, so it is plainly meant for a hen. */
function luggageTag(): THREE.Group {
  const tag = new THREE.Group();
  const cut = (points: [number, number][], color: number, z: number) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false }), card(color));
    mesh.position.z = z;
    tag.add(mesh);
  };
  cut([[-0.03, 0], [0.03, 0], [0.062, -0.035], [0.066, -0.19], [-0.062, -0.186], [-0.062, -0.035]], palette.tagPaper, 0);
  cut([[-0.04, -0.17], [0.03, -0.17], [0.022, -0.11], [0.028, -0.085], [0.01, -0.06], [-0.016, -0.062], [-0.028, -0.09]], palette.russet, 0.005);
  cut([[0.024, -0.1], [0.056, -0.092], [0.024, -0.08]], palette.pin, 0.006);
  cut([[-0.024, -0.066], [-0.026, -0.04], [-0.012, -0.05], [-0.002, -0.034], [0.006, -0.05], [0.016, -0.042], [0.01, -0.062]], palette.yarn, 0.006);
  // Clear of the roof, and turned a little towards whoever is looking.
  tag.position.set(0.185, 0.36, 0.045);
  tag.rotation.set(0, 0.25, -0.08);
  tag.updateMatrix();
  // The yarn runs from the top of the tag to the wire, and is knotted round it.
  const red = card(palette.yarn);
  const [hole, wire] = [new THREE.Vector3(0, -0.015, 0.004), HANDLE_KNOT.clone().applyMatrix4(tag.matrix.clone().invert())];
  const way = wire.clone().sub(hole);
  const yarn = rod(way.length(), 0.007, red);
  yarn.position.copy(hole).addScaledVector(way, 0.5);
  yarn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), red);
  knot.position.copy(wire);
  tag.add(yarn, knot);
  return tag;
}
