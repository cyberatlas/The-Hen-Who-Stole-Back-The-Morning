import * as THREE from 'three/webgpu';
import { placedAt, type Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { Prop } from '../../puppet/prop';
import { card, rod } from '../craft';
import { snowTop } from './ground';
import { errand, farm } from './layout';

/** From the top of the wire handle to the base. */
export const JAR_HEIGHT = 0.46;
/** The lantern has to be this close before anyone could find the jar. Too far to reach over the logs. */
const LIGHT_REACHES = 1.8;
/** Its colours in the dark, as a share of the real ones. */
const DARK = 0.04;

/** A jar of lamp oil behind the woodpile, in the darkest spot of the yard. Light has to find it before Maude can. */
export class OilJar {
  readonly group = new THREE.Group();
  /** The darkness it stands in, which stays when the jar goes. */
  readonly scenery = new THREE.Group();
  readonly prop: Prop;
  /** True once the lamp has it. */
  used = false;
  private readonly paints: { material: THREE.MeshStandardMaterial; color: THREE.Color }[] = [];
  private readonly glint = halo(0.34, 0);
  private readonly gloom = shadow();
  private lit = 0;
  /** Once she has had it in her beak she knows where she left it. */
  private found = false;

  constructor(doorway: Spot) {
    const { woodpile } = farm;
    const at = placedAt(errand.jar.behindWoodpile, { x: woodpile.at[0], z: woodpile.at[1] }, woodpile.turn);
    this.build();
    this.group.position.set(doorway.x + at.x, snowTop(at.x, at.z) + JAR_HEIGHT, doorway.z + at.z);
    this.group.rotation.y = errand.jar.turn;
    this.scenery.add(this.gloom);
    this.scenery.position.set(doorway.x, 0, doorway.z);
    this.prop = new Prop({ name: 'oil jar', group: this.group, height: JAR_HEIGHT, radius: 0.14 });
    this.prop.takeable = () => !this.used && (this.found || this.lit > 0.45);
    this.paint();
  }

  /** How well it can be seen, from 0 to 1. */
  get seen(): number {
    return this.found ? 1 : this.lit;
  }

  /** She has had it before, so she knows where it is. */
  remember(): void {
    this.found = true;
    this.paint();
  }

  update(lantern: Spot, held: boolean, seconds: number): void {
    if (held) this.found = true;
    const { spot } = this.prop;
    const near = Math.hypot(lantern.x - spot.x, lantern.z - spot.z) < LIGHT_REACHES;
    this.lit = THREE.MathUtils.clamp(this.lit + (near ? seconds : -seconds) / 0.5, 0, 1);
    this.gloom.material.opacity = 1 - 0.75 * this.lit;
    this.paint();
  }

  private paint(): void {
    const { seen } = this;
    // A black shape she couldn't take would only look like a fault.
    this.group.visible = seen > 0;
    for (const { material, color } of this.paints) material.color.copy(color).multiplyScalar(THREE.MathUtils.lerp(DARK, 1, seen));
    // The glass catches the light, which is what gives it away.
    this.glint.material.opacity = this.found ? 0 : 0.6 * seen;
  }

  private build(): void {
    const body = new THREE.Group();
    body.position.y = -JAR_HEIGHT;
    this.group.add(body);
    const make = (color: number) => {
      const material = card(color);
      this.paints.push({ material, color: new THREE.Color(color) });
      return material;
    };
    const add = (mesh: THREE.Mesh, y: number) => {
      mesh.position.y = y;
      mesh.castShadow = false;
      body.add(mesh);
      return mesh;
    };
    const round = (top: number, bottom: number, height: number) => new THREE.CylinderGeometry(top, bottom, height, 14);
    // Brown lamp oil, two thirds up. Not a warmer colour: only the morning is gold.
    add(new THREE.Mesh(round(0.118, 0.112, 0.15), make(palette.lampOil)), 0.09);
    add(new THREE.Mesh(round(0.118, 0.125, 0.018), make(palette.jarGlass)), 0.01);
    const glass = make(palette.jarGlass);
    glass.transparent = true;
    glass.opacity = 0.42;
    glass.roughness = 0.25;
    glass.depthWrite = false;
    add(new THREE.Mesh(round(0.13, 0.126, 0.22), glass), 0.12);
    add(new THREE.Mesh(round(0.085, 0.13, 0.05), glass), 0.255);
    const lid = make(palette.lanternTin);
    add(new THREE.Mesh(round(0.094, 0.094, 0.045), lid), 0.295);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.009, 6, 20, Math.PI), lid);
    handle.scale.y = 1.6;
    add(handle, 0.305);

    // A paper label with one drop drawn on it. The porch lamp wears the same.
    const label = oilLabel(make(palette.tagPaper), make(palette.lampOil));
    label.position.set(0, 0.13, 0.131);
    body.add(label);
    const string = add(rod(0.2, 0.006, make(palette.yarn)), 0.268);
    string.rotation.z = Math.PI / 2;
    string.position.z = 0.09;
    this.glint.position.set(0.05, 0.24, 0.1);
    this.glint.material.color.set(palette.paperMoon);
    body.add(this.glint);
  }
}

/** The moon's shadow of the woodpile: darkest in the middle, and laid over the snow's bumps. */
function shadow(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const { woodpile } = farm;
  const { x, z, halfWidth, halfDepth } = errand.gloom;
  const shape = new THREE.RingGeometry(0.001, 1, 36, 8);
  const points = shape.getAttribute('position');
  const colors = new Float32Array(points.count * 4);
  const ink = new THREE.Color(palette.inkBlue);
  for (let i = 0; i < points.count; i++) {
    const [px, py] = [points.getX(i), points.getY(i)];
    const at = placedAt({ x: x + px * halfWidth, z: z - py * halfDepth }, { x: woodpile.at[0], z: woodpile.at[1] }, woodpile.turn);
    points.setXYZ(i, at.x, snowTop(at.x, at.z) + 0.025, at.z);
    colors.set([ink.r, ink.g, ink.b, 0.8 * (1 - THREE.MathUtils.smoothstep(Math.hypot(px, py), 0.25, 1))], i * 4);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  shape.computeBoundingSphere();
  return new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}

/** A scrap of paper with a drop of oil on it. */
export function oilLabel(paper: THREE.Material, ink: THREE.Material): THREE.Group {
  const label = new THREE.Group();
  const cut = (shape: THREE.Shape, material: THREE.Material, z: number) => {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }), material);
    mesh.position.z = z;
    label.add(mesh);
  };
  cut(new THREE.Shape([[-0.062, -0.07], [0.058, -0.074], [0.064, 0.068], [-0.058, 0.074]].map(([x, y]) => new THREE.Vector2(x, y))), paper, 0);
  cut(new THREE.Shape().moveTo(0, 0.052).quadraticCurveTo(0.036, 0.004, 0.034, -0.018).absarc(0, -0.018, 0.034, 0, -Math.PI, true).quadraticCurveTo(-0.036, 0.004, 0, 0.052), ink, 0.005);
  return label;
}
