import * as THREE from 'three/webgpu';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { random } from '../craft';
import { cottonSnow, layCotton } from './cotton';
import { Pile, tree } from './farmView';
import { SNOW } from './ground';
import { farm, type FarPlace } from './layout';

/** How far the lid goes up, in units, before it is out of the way. */
const LIFTS = 7;

/**
 * The coop seen from the yard. The room itself has no roof, so this is a lid, as on a dollhouse:
 * it sits on the coop while the camera looks home, and lifts off as Maude goes in.
 * Its origin is the middle of the doorway.
 */
export class CoopOutside {
  readonly group = new THREE.Group();
  private readonly lid = new THREE.Group();

  /** `string` holds up the lamp in the room. It goes on for ever, so it has to go while there is a roof. */
  constructor(private readonly string: THREE.Object3D) {
    const rand = random(7);
    const { at, wide, deep, eaves, ridge } = farm.coop;
    const [x] = at;
    const half = wide / 2;
    const slope = (ridge - eaves) / half;
    const top = (across: number) => ridge - Math.abs(across) * slope;

    const pile = new Pile();
    const { box, cut, snow } = pile.at(at);
    // The gable, board by board, and the wall that the room leaves open.
    const boards = 11;
    for (let i = 0; i < boards; i++) {
      const [left, right] = [-half + (wide * i) / boards + 0.015, -half + (wide * (i + 1)) / boards - 0.015];
      const low = eaves - 0.16 - rand() * 0.06;
      const peak: [number, number][] = left < 0 && right > 0 ? [[0, ridge]] : [];
      cut(palette.farRed, [[left, low], [right, low], [right, top(right)], ...peak, [left, top(left)]], 0.09, [0, 0, -0.33 - rand() * 0.02]);
      box(palette.farRed, [0.12, eaves + 0.1, deep / boards - 0.03], [half - 0.02, eaves / 2, (deep * (i + 0.5)) / boards - 0.15]);
    }
    // The room's own front wall is only the back of its boards. These face the yard, on either side of the door.
    const [doorLeft, doorRight] = [-x - 0.72, -x + 0.72];
    for (let i = 0; i < boards; i++) {
      const [left, right] = [-half + (wide * i) / boards + 0.02, -half + (wide * (i + 1)) / boards - 0.02];
      for (const [from, to] of [[left, Math.min(right, doorLeft)], [Math.max(left, doorRight), right]]) {
        if (to - from > 0.05) box(palette.farRed, [to - from, eaves - 0.05, 0.04], [(from + to) / 2, eaves / 2, -0.22 - rand() * 0.015]);
      }
    }
    // The far wall, or the open door would show the night beyond.
    box(palette.barnRed, [wide, eaves + 0.1, 0.1], [0, eaves / 2, deep - 0.05]);
    box(palette.farRed, [1.5, 0.5, 0.04], [-x, eaves - 0.12, -0.23]);
    for (const side of [-1, 1]) {
      const long = Math.hypot(half, ridge - eaves) + 0.45;
      box(palette.farRoof, [long, 0.1, deep + 0.7], [side * (half / 2 + 0.17), (ridge + eaves) / 2 - 0.02, deep / 2 - 0.3], [0, 0, -side * Math.atan(slope)]);
    }
    const over = half + 0.5;
    snow([[-over, top(over) + 0.05], [0, ridge + 0.1], [over, top(over) + 0.05]], { depth: deep + 0.85, thick: 0.26, round: 0.32, fine: 0.14, seed: 61 }, deep / 2 - 0.3);

    // A window shaped like an egg, with somebody's lamp behind it.
    const [y, z] = [farm.coop.window, -0.36];
    const egg = (size: number) => new THREE.Shape(Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2;
      return new THREE.Vector2(Math.sin(angle) * size * (0.76 - 0.1 * Math.cos(angle)), Math.cos(angle) * size);
    }));
    const foot = SNOW;
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(egg(0.4)), new THREE.MeshBasicMaterial({ color: palette.lampFar, fog: false, side: THREE.DoubleSide }));
    pane.position.set(x, foot + y, z - 0.012);
    const frame = egg(0.5);
    frame.holes.push(egg(0.4));
    pile.add(palette.farRoof, new THREE.ExtrudeGeometry(frame, { depth: 0.07, bevelEnabled: false }), new THREE.Matrix4().setPosition(x, foot + y, z - 0.07));
    box(palette.farRoof, [0.045, 0.8, 0.04], [0, y, z - 0.04]);
    box(palette.farRoof, [0.6, 0.045, 0.04], [0, y - 0.04, z - 0.04]);
    const haze = halo(2.6, 0.5);
    haze.position.set(x, foot + y, z - 0.25);
    // It would cut into the boards when it is seen from one side.
    haze.material.depthTest = false;
    this.lid.add(pile.build(), pane, haze);

    // What lies behind the coop, only there while it can be seen: snow to the end of the world, and a few trees.
    const { distance, width } = farm.sky;
    const field = new THREE.PlaneGeometry(width, distance, 40, 24).rotateX(-Math.PI / 2).translate(0, SNOW + 0.012, distance / 2);
    const points = field.getAttribute('position');
    for (let i = 0; i < points.count; i++) points.setY(i, points.getY(i) + 2.2 * THREE.MathUtils.smoothstep(points.getZ(i), 14, 60) * (1 + 0.5 * Math.sin(points.getX(i) * 0.09 + 1)));
    layCotton(field);
    field.computeVertexNormals();
    const shade = new Float32Array(points.count * 3);
    for (let i = 0; i < points.count; i++) shade.fill(THREE.MathUtils.lerp(0.53, 1.35, THREE.MathUtils.smoothstep(points.getZ(i), 0, 12)), i * 3, i * 3 + 3);
    field.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    const wood = new Pile();
    for (const { at: spot, height, seed } of farm.coop.trees) tree(wood, spot as FarPlace, height, random(seed));
    this.group.add(this.lid, new THREE.Mesh(field, cottonSnow()), wood.build());
  }

  /** `there` is whether the camera is on its way home, and `lifted` how far the lid is up, from 0 to 1. */
  update(there: boolean, lifted: number): void {
    this.group.visible = there;
    this.lid.position.y = LIFTS * lifted;
    this.lid.visible = lifted < 0.98;
    this.string.visible = !there || lifted > 0.3;
  }
}
