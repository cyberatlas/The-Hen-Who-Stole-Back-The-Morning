import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { EARTH, reachOf, type Digging, type Hollow } from '../../core/digging';
import { seeded } from '../../core/random';
import { palette } from '../../light/palette';
import { stillFelt } from '../../puppet/craft';

/** As many patches of ground as there can be hollows, and a few for the story. */
const PATCHES = 60;
/** Snow in a hollow gets less of the sky. */
const SHADE = 2.1;
const STEP = 0.04;

/** A scrap of brown felt with an edge nobody measured, and a few lumps in it. */
function patch(): THREE.BufferGeometry {
  const rand = seeded(271);
  const [rings, sides] = [4, 18];
  const shape = new THREE.RingGeometry(0.001, 1, sides, rings).rotateX(-Math.PI / 2);
  const points = shape.getAttribute('position');
  const uneven = Array.from({ length: sides }, () => 0.9 + rand() * 0.14);
  for (let i = 0; i < points.count; i++) {
    const side = i % (sides + 1) % sides;
    const [x, z] = [points.getX(i) * uneven[side], points.getZ(i) * uneven[side]];
    const lump = i < sides + 1 ? 0 : (Math.sin(x * 9 + 1) * Math.sin(z * 8)) * 0.012;
    points.setXYZ(i, x, lump, z);
  }
  shape.computeVertexNormals();
  return shape;
}

/**
 * A sheet of snow that can be dug. It pushes the sheet's own points down, so the sheet needs
 * squares of about 0.16 units wherever she can dig. Under it lies brown felt, which shows where
 * the snow is gone.
 */
export class DugSnow {
  /** The ground under the snow. Put it beside the sheet. */
  readonly earth: THREE.InstancedMesh;
  private readonly base: { points: Float32Array; normals: Float32Array; colors: Float32Array };
  private readonly piece = new THREE.Object3D();
  private readonly patches = new Map<Hollow, number>();
  private laid = 0;

  /** `origin` is where the sheet's own middle is in the world, and `top` how high its snow lies there, undug. */
  constructor(private readonly sheet: THREE.Mesh, private readonly digging: Digging, private readonly origin: Spot, private readonly top: (spot: Spot) => number) {
    const copy = (name: string) => Float32Array.from(sheet.geometry.getAttribute(name).array);
    this.base = { points: copy('position'), normals: copy('normal'), colors: copy('color') };
    this.earth = new THREE.InstancedMesh(patch(), stillFelt(palette.soil), PATCHES);
    this.earth.frustumCulled = false;
    this.earth.receiveShadow = sheet.receiveShadow;
    this.piece.scale.setScalar(0);
    this.piece.updateMatrix();
    for (let i = 0; i < PATCHES; i++) this.earth.setMatrixAt(i, this.piece.matrix);
  }

  /** Shapes the snow after whatever has been dug since the last time. */
  update(): void {
    const touched = this.digging.takeTouched();
    if (touched.length === 0) return;
    for (const hollow of touched) {
      this.press(hollow);
      this.lay(hollow);
    }
    for (const name of ['position', 'normal', 'color']) this.sheet.geometry.getAttribute(name).needsUpdate = true;
    this.earth.instanceMatrix.needsUpdate = true;
  }

  private press(hollow: Hollow): void {
    const { base: { points, normals, colors }, digging, origin } = this;
    const [position, normal, color] = ['position', 'normal', 'color'].map((name) => this.sheet.geometry.getAttribute(name));
    const [atX, atZ, reach] = [hollow.spot.x - origin.x, hollow.spot.z - origin.z, reachOf(hollow)];
    const facing = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
      if (Math.abs(x - atX) > reach || Math.abs(z - atZ) > reach) continue;
      const at = (dx: number, dz: number) => digging.shape({ x: x + origin.x + dx, z: z + origin.z + dz });
      const change = at(0, 0);
      position.setY(i, y + change);
      const up = normals[i * 3 + 1];
      facing.set(
        normals[i * 3] - (up * (at(STEP, 0) - at(-STEP, 0))) / (2 * STEP), up,
        normals[i * 3 + 2] - (up * (at(0, STEP) - at(0, -STEP))) / (2 * STEP),
      ).normalize();
      normal.setXYZ(i, facing.x, facing.y, facing.z);
      const light = 1 + (change < 0 ? digging.pit({ x: x + origin.x, z: z + origin.z }) * SHADE : change);
      color.setXYZ(i, colors[i * 3] * light, colors[i * 3 + 1] * light, colors[i * 3 + 2] * light);
    }
  }

  /** The felt lies as steeply as the snow above it did. */
  private lay(hollow: Hollow): void {
    const { piece, patches, top } = this;
    const { x, z } = hollow.spot;
    if (!this.digging.hollows.includes(hollow)) {
      const old = patches.get(hollow);
      if (old === undefined) return;
      piece.scale.setScalar(0);
      piece.updateMatrix();
      this.earth.setMatrixAt(old, piece.matrix);
      return;
    }
    if (patches.has(hollow)) return;
    const slot = this.laid++ % PATCHES;
    for (const [other, taken] of patches) if (taken === slot) patches.delete(other);
    patches.set(hollow, slot);
    const wide = hollow.radius * 0.8;
    const slope = (dx: number, dz: number) => (top({ x: x + dx, z: z + dz }) - top({ x: x - dx, z: z - dz })) / (2 * wide);
    const up = new THREE.Vector3(-slope(wide, 0), 1, -slope(0, wide)).normalize();
    piece.position.set(x - this.origin.x, top(hollow.spot) - EARTH, z - this.origin.z);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x * 7 + z * 3));
    piece.scale.set(wide, 1, wide);
    piece.updateMatrix();
    this.earth.setMatrixAt(slot, piece.matrix);
  }
}
