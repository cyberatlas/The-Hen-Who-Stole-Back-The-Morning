import * as THREE from 'three/webgpu';
import type { Spot } from '../../core/collide';
import { OwlBird } from '../../puppet/owlBird';
import type { OwlDesign } from '../../puppet/owlDesigns';
import { Stepper } from '../../puppet/stepper';
import { DIVE, type Owl } from './owl';

type Point = [x: number, y: number];

/** One wing seen from above, from its shoulder outwards. y points the way it flies. */
const WING: Point[] = [[0, 0.5], [1.1, 0.72], [2.1, 0.42], [2.9, -0.2], [2.3, -0.12], [2.2, -0.42], [1.65, -0.24], [1.5, -0.55], [0.95, -0.36], [0.7, -0.62], [0, -0.5]];
const BODY: Point[] = [[-0.3, 0.75], [-0.26, 1.02], [-0.12, 0.88], [0.12, 0.88], [0.26, 1.02], [0.3, 0.75], [0.36, 0.55], [0.36, -0.5], [0.22, -0.65], [0.42, -1.15], [0, -1.05], [-0.42, -1.15], [-0.22, -0.65], [-0.36, -0.5], [-0.36, 0.55]];

const cut = (points: Point[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** How far the wings are out in each pose, when it flaps: 1 is flat. */
const FLAP = [1, 0.94, 0.8, 0.66, 0.74, 0.9];

/** A wing shadow cut from ink-blue card that slides over the snow. Painted, so it costs no second light. */
export class OwlShadow {
  readonly group = new THREE.Group();
  private readonly wings: THREE.Mesh[];
  private readonly ink = new THREE.MeshBasicMaterial({ color: 0x070b1c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  private readonly stepper = new Stepper();

  /** `ground` is the highest snow near a spot, so that no bank sticks out through it. */
  constructor(private readonly ground: (spot: Spot) => number) {
    // Lying flat, with its beak towards +z.
    const flat = (points: Point[]) => new THREE.Mesh(new THREE.ShapeGeometry(cut(points)).rotateX(Math.PI / 2), this.ink);
    // The wings begin at the shoulders, so that nothing is painted twice.
    this.wings = [flat(WING), flat(WING.map(([x, y]): Point => [-x, y]))];
    this.wings.forEach((wing, i) => (wing.position.x = i ? -0.36 : 0.36));
    this.group.add(flat(BODY), ...this.wings);
    this.group.scale.setScalar(1.25);
  }

  update({ state, at, heading, into }: Owl, seconds: number): void {
    const newPose = this.stepper.tick(seconds);
    const gone = state === 'away';
    this.group.visible = !gone;
    if (gone) {
      this.ink.opacity = 0;
      return;
    }
    // It glides: like Maude's, its place moves smoothly and only its pose steps.
    this.group.position.set(at.x, this.ground(at) + 0.05, at.z);
    this.group.rotation.y = heading;
    this.ink.opacity = Math.min(0.82, this.ink.opacity + seconds * 1.6);
    // The closer to the ground, the smaller and darker.
    this.group.scale.setScalar(state === 'diving' ? THREE.MathUtils.lerp(1.25, 0.8, Math.min(1, into / DIVE)) : 1.25);
    if (!newPose) return;
    // A few beats, then a long glide.
    const beat = this.stepper.pose % 22;
    for (const wing of this.wings) wing.scale.x = beat < 12 ? FLAP[beat % FLAP.length] : 1;
  }
}

/** Where a dive begins, above and beyond the light, and where its feet end up, just in front of her. */
const FROM = new THREE.Vector3(0, 5.2, -4.6);
const TO = new THREE.Vector3(0, 0.25, -1.25);

/** Seconds of looking about before it remembers its manners. */
export const WAKES = 1.7;

/** How pale it is on its branch, where only the moon reaches it, and beside a lantern. */
const PALE = { perched: 2, lit: 1 };

/** Puts the Owl's puppet wherever its rule says it is. */
export class OwlInTheField {
  readonly group = new THREE.Group();
  private bird!: OwlBird;
  private doing: 'perched' | 'out' | 'diving' | 'sorry' | 'bed' | 'friend' = 'perched';
  private awake = 0;

  constructor(design: OwlDesign, private readonly perch: THREE.Vector3) {
    this.dress(design);
  }

  /** Changes how it looks. */
  dress(design: OwlDesign): void {
    this.bird = new OwlBird(design);
    this.group.clear();
    this.group.add(this.bird.group);
    this.settle();
  }

  /** Back on its perch, as if nothing had happened. */
  settle(): void {
    this.doing = 'perched';
    this.bird.place(this.perch, 0);
    this.bird.do('perched');
    this.bird.pale = PALE.perched;
  }

  /** Light on its branch at last. Nothing else will happen tonight. */
  goToBed(act: 'waking' | 'dozing' | 'asleep'): void {
    if (this.doing !== 'bed') this.settle();
    this.doing = 'bed';
    this.bird.do(act);
  }

  /** It has slept, and it is in a good mood. */
  wakeUp(): void {
    this.doing = 'friend';
    this.awake = 0;
    this.bird.do('waking');
  }

  get speech(): THREE.Vector3 {
    return this.bird.speech;
  }

  /** On its perch while it waits, out of sight while only its shadow shows, and coming down on her feet first. */
  update({ state }: Owl, light: Spot, talking: boolean, seconds: number): void {
    const at = new THREE.Vector3(light.x, 0, light.z);
    const { bird } = this;
    if (this.doing === 'bed') {
      // It has other things on its mind.
    } else if (this.doing === 'friend') {
      this.awake += seconds;
      if (this.awake > WAKES) bird.do(talking ? 'talking' : 'perched');
    } else if (state === 'diving') {
      if (this.doing !== 'diving') {
        bird.place(at.clone().add(FROM), 0);
        bird.pale = PALE.lit;
        bird.swoop(at.clone().add(TO), DIVE);
        this.doing = 'diving';
      }
    } else if (state !== 'away') this.doing = 'out';
    else if (this.doing === 'diving') {
      // It stays beside her until the picture has closed.
      bird.do('sorry');
      this.doing = 'sorry';
    } else if (this.doing === 'out') this.settle();
    if (this.doing === 'perched') bird.do(talking ? 'talking' : 'perched');
    this.group.visible = this.doing !== 'out';
    bird.watch(this.doing === 'diving' || this.doing === 'bed' ? null : at);
    bird.update(seconds);
  }
}
