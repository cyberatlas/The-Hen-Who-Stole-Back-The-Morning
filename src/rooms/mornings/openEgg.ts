import * as THREE from 'three/webgpu';
import { framingDistance } from '../../core/camera';
import { paperBehind } from '../../core/paper';
import { halo } from '../../light/glow';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { mornings, type MorningName } from '../../story/mornings';
import { card } from '../craft';
import { eggPath, eggSkin, halfOutline, outline } from './egg';
import { INSIDE, sheet } from './paperCuts';
import { scenes } from './scenes';

const TALL = 2;
const FOV = 26;
/** How the front swings open, one number for each pose. It sticks, gives, and swings a little too far. */
const SWING = [0, 0, 0.05, 0.03, 0.12, 0.5, 1.05, 1.6, 2.0, 2.2, 2.12, 2.16];
/** The poses in which it knocks before it opens. */
const KNOCKS = [0.1, 0.02, -0.08, -0.02, 0.04];
/** Poses for the morning to come up at the back. */
const DAWNS = 9;
/** Poses before a tap may shut it again, so that the tap that opened it doesn't. */
const HOLDS = 9;

const flat = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });

interface Moving {
  cards: THREE.Mesh[];
  at: (pose: number) => { x?: number; y?: number; turn?: number; card?: number };
  scale: number;
}

/** A painted egg on the dark table, opened like a locket. It has a scene and a camera of its own, and the game waits meanwhile. */
export class OpenEgg {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  /** Whose morning is open, or null. */
  name: MorningName | null = null;
  private readonly stepper = new Stepper();
  private readonly built = new Map<MorningName, { whole: THREE.Group; door: THREE.Group; moving: Moving[]; back: THREE.MeshBasicMaterial; glow: THREE.Sprite }>();
  private readonly slip = document.createElement('div');
  private readonly title = document.createElement('strong');
  private readonly words = document.createElement('span');
  private readonly note = document.createElement('small');
  private seconds = 0;
  private shut: () => void = () => {};

  constructor(parent: HTMLElement) {
    this.scene.background = new THREE.Color(palette.inkBlue).multiplyScalar(0.8);
    const table = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), card(0x3a3f66));
    table.position.y = -TALL / 2 - 0.02;
    table.receiveShadow = true;
    this.scene.add(table, new THREE.HemisphereLight(palette.moonBlue, palette.inkBlue, 1.3));
    const lamp = new THREE.PointLight(palette.amber, 38, 14, 1.6);
    lamp.position.set(1.7, 2.3, 3.2);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(512, 512);
    lamp.shadow.bias = -0.004;
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.radius = 4;
    // The night, from the left, or nobody would see how the open half is painted.
    const night = new THREE.DirectionalLight(palette.moonBlue, 2.6);
    night.position.set(-5, 2.5, 2);
    this.scene.add(lamp, night);
    this.scene.fog = new THREE.Fog(new THREE.Color(palette.inkBlue).multiplyScalar(0.8), 7, 14);

    this.slip.className = 'remembered';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    this.slip.append(this.title, this.words, this.note);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
  }

  /** Opens one. `first` is true for one she has only just found, and `shut` runs once it is closed again. */
  show(name: MorningName, first: boolean, shut: () => void = () => {}): void {
    for (const { whole } of this.built.values()) whole.visible = false;
    this.egg(name).whole.visible = true;
    const { whose, lines } = mornings.find((one) => one.name === name)!;
    this.title.textContent = whose;
    this.words.replaceChildren(...lines.flatMap((line, i) => (i ? [document.createElement('br'), line] : [line])));
    this.note.textContent = first ? 'She tucks it under her, for the shelf at home.' : '';
    this.name = name;
    this.shut = shut;
    this.seconds = 0;
    this.stepper.pose = 0;
    this.strike();
    document.body.classList.add('egg-open');
  }

  /** True once a tap or a peck may shut it. */
  get ready(): boolean {
    return this.name !== null && this.stepper.pose > KNOCKS.length + SWING.length + HOLDS;
  }

  close(): void {
    if (!this.ready) return;
    this.name = null;
    this.slip.hidden = true;
    document.body.classList.remove('egg-open');
    this.shut();
  }

  update(seconds: number, aspect: number): void {
    if (this.name === null) return;
    this.seconds += seconds;
    if (this.stepper.tick(seconds)) this.strike();
    // Wide enough for the open half at the left. The camera glides, and never quite stands still.
    const { camera } = this;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // On a phone held sideways the slip takes up more of the height.
    const low = aspect > 1.9 ? 0.2 : 0;
    const distance = framingDistance({ halfWidth: 1.8, halfHeight: 1.5 + low * 1.4, fov: FOV, aspect });
    const sway = Math.sin(this.seconds * 0.45) * 0.075;
    // The slip lies along the bottom, so the egg stands a little above the middle.
    camera.position.set(-0.36 + Math.sin(sway) * distance, 0.12, Math.cos(sway) * distance);
    camera.lookAt(-0.36, -0.27 - low, 0);
    camera.updateMatrixWorld();
  }

  private strike(): void {
    const { whole, door, moving, back, glow } = this.egg(this.name!);
    const { pose } = this.stepper;
    whole.rotation.z = KNOCKS[pose] ?? 0;
    const open = Math.max(0, pose - KNOCKS.length);
    door.rotation.y = -SWING[Math.min(open, SWING.length - 1)];
    const stands = open - 6;
    for (const { cards, at, scale } of moving) {
      const { x = 0, y = 0, turn = 0, card: shown = 0 } = at(Math.max(0, stands));
      cards.forEach((one, i) => {
        one.visible = i === shown;
        one.position.x = x * scale;
        one.position.y = y * scale;
        one.rotation.z = turn;
      });
    }
    const light = Math.min(1, Math.max(0, stands) / DAWNS);
    back.color.setRGB(0.32, 0.2, 0.34).lerp(new THREE.Color(1.5, 0.82, 0.56), light);
    glow.material.opacity = light * (0.5 + (pose % 3) * 0.012);
    this.slip.hidden = open < SWING.length;
  }

  private egg(name: MorningName) {
    const old = this.built.get(name);
    if (old) return old;
    const whole = new THREE.Group();
    const wood = card(0xb3a3ab);
    wood.side = THREE.DoubleSide;
    const inside = (from: number) => new THREE.Mesh(new THREE.LatheGeometry(halfOutline(TALL * INSIDE, 48), 40, from, Math.PI), wood);
    const rim = () => {
      const shape = new THREE.Shape(eggPath(TALL));
      shape.holes.push(new THREE.Path(eggPath(TALL * INSIDE)));
      return new THREE.Mesh(new THREE.ShapeGeometry(shape), wood);
    };
    // Deeper than an egg is, which nobody can see, so that the sheets at the back still reach its sides.
    const [behind, hollow] = [eggSkin(name, TALL, 'back'), inside(Math.PI / 2)];
    behind.scale.z = hollow.scale.z = 1.7;
    whole.add(behind, hollow, rim());
    // The other half turns on a pin at the left, where the egg is widest.
    const [widest] = outline(-0.19, TALL);
    const door = new THREE.Group();
    door.position.x = -widest;
    const half = new THREE.Group();
    half.position.set(widest, 0, 0.004);
    half.add(eggSkin(name, TALL, 'front'), inside(-Math.PI / 2), rim());
    door.add(half);
    whole.add(door);

    const back = flat(0xffffff);
    const light = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(eggPath(TALL * 0.8))), back);
    light.position.z = -0.47;
    whole.add(light);
    const glow = halo(1.5, 0);
    glow.position.set(0, 0.15, -0.4);
    const moving: Moving[] = [];
    scenes[name].forEach(({ deep, draw, moves }, i) => {
      const drawings = Array.isArray(draw) ? draw : [draw];
      const cards = drawings.map((one, k) => {
        const piece = sheet(i * 7 + k + name.length * 40, !moves, one);
        piece.position.z = -deep;
        // A little bigger the further back it stands, or there would be a gap round it.
        piece.scale.setScalar(1 + deep / 8);
        piece.renderOrder = i + 1;
        whole.add(piece);
        return piece;
      });
      if (moves) moving.push({ cards, at: moves, scale: 1 + deep / 8 });
    });
    // Over the sky, and behind everything that stands in front of it.
    glow.renderOrder = 1.5;
    whole.add(glow);
    this.scene.add(whole);
    const egg = { whole, door, moving, back, glow };
    this.built.set(name, egg);
    return egg;
  }
}
