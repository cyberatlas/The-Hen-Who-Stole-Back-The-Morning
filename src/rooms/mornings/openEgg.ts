import * as THREE from 'three/webgpu';
import { framingDistance } from '../../core/camera';
import { paperBehind } from '../../core/paper';
import { palette } from '../../light/palette';
import { Stepper } from '../../puppet/stepper';
import { mornings, type MorningName } from '../../story/mornings';
import { eggPath, eggSkin, halfOutline, outline, paintCoat } from './egg';
import { Daylight, INSIDE, sheet } from './paperCuts';
import { scenes } from './scenes';
import { limewood, lining } from './trinketBox';

const TALL = 2;
const FOV = 26;
/** Halfway between the lid's far edge and the egg's. */
const MIDDLE = -0.62;
/** How the front swings open, one number for each pose. It sticks, gives, and swings a little too far. */
const SWING = [0, 0, 0.05, 0.03, 0.12, 0.5, 1.05, 1.6, 2.0, 2.2, 2.12, 2.16];
/** The poses in which it knocks before it opens. */
const KNOCKS = [0.1, 0.02, -0.08, -0.02, 0.04];
/** Poses for the morning to come up at the back. */
const DAWNS = 9;
/** Poses before a tap may shut it again, so that the tap that opened it doesn't. */
const HOLDS = 9;

interface Moving {
  cards: THREE.Mesh[];
  at: (pose: number) => { x?: number; y?: number; turn?: number; card?: number };
  scale: number;
}

interface Opened {
  name: MorningName;
  whole: THREE.Group;
  door: THREE.Group;
  moving: Moving[];
  light: Daylight;
}

/** What comes out of the egg and falls on the table, once it is light in there. */
const SPILL = 3.2;

/** A painted egg on the dark table, opened like a locket. It has a scene and a camera of its own, and the game waits meanwhile. */
export class OpenEgg {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  /** Whose morning is open, or null. */
  name: MorningName | null = null;
  private readonly stepper = new Stepper();
  /** Only the last one opened is kept: the paper in them is big. */
  private built: Opened | null = null;
  private readonly wood = new THREE.MeshStandardMaterial({ map: limewood('#a3928f'), roughness: 0.8 });
  private readonly dark = new THREE.Fog(new THREE.Color(palette.inkBlue).multiplyScalar(0.8), 7, 14);
  private readonly spill = new THREE.PointLight(0xffb59a, 0, 5, 1.7);
  private readonly slip = document.createElement('div');
  private readonly title = document.createElement('strong');
  private readonly words = document.createElement('span');
  private readonly note = document.createElement('small');
  private seconds = 0;
  private shut: () => void = () => {};

  constructor(parent: HTMLElement) {
    this.scene.background = new THREE.Color(palette.inkBlue).multiplyScalar(0.8);
    const boards = limewood('#3b3a5c', 29);
    boards.repeat.set(5, 5);
    boards.rotation = Math.PI / 2;
    const table = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: boards, roughness: 0.9 }));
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
    const night = new THREE.DirectionalLight(new THREE.Color(palette.moonBlue).lerp(new THREE.Color(palette.paperMoon), 0.6), 1.9);
    night.position.set(-5, 2.5, 2);
    this.spill.position.set(0, 0.1, 0.55);
    this.scene.add(lamp, night, this.spill);
    this.scene.fog = this.dark;

    this.slip.className = 'remembered';
    this.slip.setAttribute('role', 'status');
    this.slip.hidden = true;
    this.slip.append(this.title, this.words, this.note);
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
  }

  /** Opens one. `first` is true for one she has only just found, and `shut` runs once it is closed again. */
  show(name: MorningName, first: boolean, shut: () => void = () => {}): void {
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
    const low = aspect > 1.9 ? 0.2 : aspect > 1.55 ? 0.1 : 0;
    const distance = framingDistance({ halfWidth: 1.6, halfHeight: 1.5 + low * 1.4, fov: FOV, aspect });
    // The dark begins behind the egg, however far off the camera has to stand.
    [this.dark.near, this.dark.far] = [distance, distance + 7];
    const sway = Math.sin(this.seconds * 0.45) * 0.075;
    // The slip lies along the bottom, so the egg stands a little above the middle.
    camera.position.set(MIDDLE + Math.sin(sway) * distance, 0.12, Math.cos(sway) * distance);
    camera.lookAt(MIDDLE, -0.27 - low, 0);
    camera.updateMatrixWorld();
  }

  private strike(): void {
    const { whole, door, moving, light } = this.egg(this.name!);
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
    light.up.value = Math.min(1, Math.max(0, stands) / DAWNS);
    this.spill.intensity = SPILL * light.up.value;
    this.slip.hidden = open < SWING.length;
  }

  private egg(name: MorningName): Opened {
    if (this.built?.name === name) return this.built;
    if (this.built) this.discard(this.built);
    const whole = new THREE.Group();
    const coat = paintCoat(name, 3);
    const rim = () => {
      const shape = new THREE.Shape(eggPath(TALL));
      shape.holes.push(new THREE.Path(eggPath(TALL * INSIDE)));
      return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -0.028), this.wood);
    };
    // The paper stands in this half, and covers all there is to see of its inside.
    const behind = eggSkin(name, TALL, 'back', 40, coat);
    behind.scale.z = 1.4;
    const edge = rim();
    edge.receiveShadow = true;
    whole.add(behind, edge);
    // The other half turns on a pin at the left, where the egg is widest.
    const [widest] = outline(-0.19, TALL);
    const door = new THREE.Group();
    door.position.x = -widest;
    const half = new THREE.Group();
    half.position.set(widest, 0, 0.004);
    const paper = new THREE.MeshStandardMaterial({ map: lining(name), roughness: 0.95, side: THREE.BackSide });
    const lined = new THREE.Mesh(new THREE.LatheGeometry(halfOutline(TALL * INSIDE, 48), 40, -Math.PI / 2, Math.PI), paper);
    lined.receiveShadow = true;
    const lip = rim();
    // Turned to face out of the lid and not into it.
    lip.scale.z = -1;
    half.add(eggSkin(name, TALL, 'front', 40, coat), lined, lip);
    door.add(half);
    whole.add(door);

    const { sun, layers } = scenes[name];
    const light = new Daylight();
    light.from.value.set(...sun);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), light.behind());
    back.position.z = -0.47;
    whole.add(back);
    const moving: Moving[] = [];
    layers.forEach(({ deep, draw, moves, lit, patch }, i) => {
      const drawings = Array.isArray(draw) ? draw : [draw];
      // A little bigger the further back it stands, as if it were drawn on the opening.
      const scale = 1 + deep / 8;
      const cards = drawings.map((one, k) => {
        const piece = sheet(i * 7 + k + name.length * 40, light, { deep, lit, patch }, one);
        piece.position.z = -deep;
        piece.scale.setScalar(scale);
        piece.renderOrder = i + 1;
        whole.add(piece);
        return piece;
      });
      if (moves) moving.push({ cards, at: moves, scale });
    });
    this.scene.add(whole);
    this.built = { name, whole, door, moving, light };
    return this.built;
  }

  private discard({ whole }: Opened): void {
    this.scene.remove(whole);
    whole.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.dispose();
      if (part.material === this.wood) return;
      const { map } = part.material as THREE.MeshStandardMaterial;
      (map ?? (part.userData.map as THREE.Texture | undefined))?.dispose();
      (part.material as THREE.Material).dispose();
    });
  }
}
