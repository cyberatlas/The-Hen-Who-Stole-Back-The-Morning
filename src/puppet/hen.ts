import * as THREE from 'three/webgpu';
import type { Ground } from '../core/collide';
import type { Push } from '../core/input';
import type { GameState } from '../core/testMode';
import { seeded, shiftGrain } from './craft';
import { CHOSEN, designs } from './designs';
import { buildMaudeForRoom, type Puppet } from './maude';
import { effortAt, maudePose, Poser } from './poses';
import { Stepper } from './stepper';
import { Walker } from './walk';

/** The top of the floorboards. */
const FLOOR_HEIGHT = 0.07;

/** Light bounced off a card, held near her on the camera's side so she never turns into a dark blob. */
const BOUNCE = { color: 0xffb794, strength: 2, reach: 3, out: 1.25, height: 0.5 };

/** Maude in the game: her body changes pose 12 times a second, her position glides. */
export class Hen {
  readonly puppet: Puppet;
  /** Casts no shadow: the room's main lamp is the only light that does. */
  readonly bounce = new THREE.PointLight(BOUNCE.color, BOUNCE.strength, BOUNCE.reach, 1.4);
  /** True makes her position jump with each pose too, to compare. */
  stepsPosition = false;
  private readonly walker: Walker;
  private readonly stepper = new Stepper();
  private readonly poser: Poser;
  private readonly grain = seeded(97);

  constructor(start: { x: number; z: number; heading: number }, ground: Ground, private readonly up: { x: number; z: number }) {
    this.puppet = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!);
    this.poser = new Poser(this.puppet);
    this.walker = new Walker(start, start.heading, ground, up);
    this.pose();
    this.place();
  }

  update(push: Push, seconds: number): void {
    this.walker.move(push, seconds);
    const newPose = this.stepper.tick(seconds);
    if (newPose) this.pose();
    if (newPose || !this.stepsPosition) this.place();
  }

  /** Her real spot and speed, for the camera. It never follows the poses. */
  get motion(): { spot: { x: number; z: number }; velocity: { x: number; z: number } } {
    const { spot, velocity } = this.walker;
    return { spot, velocity };
  }

  state(): GameState['maude'] {
    const { spot, heading, speed } = this.walker;
    const { x, z } = this.puppet.root.position;
    return { x: spot.x, z: spot.z, heading, speed, pose: this.stepper.pose, drawn: { x, z } };
  }

  private pose(): void {
    const { speed, travelled, heading } = this.walker;
    this.poser.show(maudePose(this.stepper.pose, travelled, effortAt(speed)));
    // Turning is part of the pose, so it steps.
    this.puppet.root.rotation.y = heading;
    // Standing still she is left alone, or she would seem to crawl with static.
    if (speed > 0 || this.stepper.pose % 6 === 0) shiftGrain(this.grain);
  }

  private place(): void {
    const { x, z } = this.walker.spot;
    this.puppet.root.position.set(x, FLOOR_HEIGHT, z);
    this.bounce.position.set(x - this.up.x * BOUNCE.out, BOUNCE.height, z - this.up.z * BOUNCE.out);
  }
}
