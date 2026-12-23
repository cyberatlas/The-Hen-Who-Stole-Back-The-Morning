import * as THREE from 'three/webgpu';
import { card, rod } from '../rooms/craft';
import { Flame, halo, litPaper } from './glow';
import { palette } from './palette';

export interface Lantern {
  /**
   * Its origin is the top of the handle, the point that hangs on a hook or sits in
   * a beak. The base is `LANTERN_HEIGHT` below.
   */
  group: THREE.Group;
  flame: Flame;
}

/** From the top of the handle to the base. Under half a hen. */
export const LANTERN_HEIGHT = 0.5;

/** Maude's lantern. It belongs to no room, so it can be carried between them. */
export function buildLantern(): Lantern {
  const group = new THREE.Group();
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
  add(litPaper(0.092, 0.19, 10), 0.155);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.135, 0.06, 10), tin), 0.28);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.045, 10), tin), 0.33);

  for (let i = 0; i < 4; i++) {
    const angle = ((i + 0.5) / 4) * Math.PI * 2;
    const wire = add(rod(0.2, 0.008, tin), 0.155);
    wire.position.x = Math.sin(angle) * 0.108;
    wire.position.z = Math.cos(angle) * 0.108;
  }

  // A wire handle, from the shoulders up over the top.
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.009, 6, 20, Math.PI), tin);
  handle.scale.y = 1.8;
  add(handle, 0.285);

  const haze = halo(1.5, 0.5);
  haze.position.y = 0.155;
  body.add(haze);

  // A simple glow: only the room's main lamp casts shadows.
  const light = new THREE.PointLight(palette.amber, 1, 3.6, 1.6);
  light.position.y = 0.155;
  body.add(light);

  return { group, flame: new Flame(light, 2.6, haze) };
}
