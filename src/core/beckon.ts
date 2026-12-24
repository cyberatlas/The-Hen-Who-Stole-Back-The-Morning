import { MathUtils, Vector3, type Camera } from 'three/webgpu';
import type { Lantern } from '../light/lantern';
import { paperBehind } from './paper';
import { followWay } from './way';

/** Seconds between the lantern's little swings, until she first picks it up. */
const EVERY = 2.6;
/** How brightly it burns when she could pick it up, and for good once she has. 1 is how it hung there. */
const BRIGHT = { near: 1.45, hers: 1.6 };

interface Picker {
  inReach: string | null;
  holding: string | null;
}

/**
 * How the lantern says "pick me up" without a tutorial. It stirs on its peg, burns
 * brighter when Maude is close enough, and the first time shows which key to press.
 */
export class Beckon {
  private readonly slip = document.createElement('div');
  private readonly spot = new Vector3();
  private waited = 0;
  private learned = false;
  private keys = false;

  constructor(parent: HTMLElement, private readonly lantern: Lantern) {
    this.slip.className = 'key-slip';
    const key = document.createElement('kbd');
    key.textContent = 'E';
    this.slip.append(key, 'Peck');
    this.slip.hidden = true;
    parent.append(this.slip);
    paperBehind(this.slip, 'slip');
    followWay((way) => (this.keys = way === 'keyboard'));
  }

  update({ inReach, holding }: Picker, camera: Camera, seconds: number): void {
    const { prop, flame, group } = this.lantern;
    if (holding) this.learned = true;
    const near = inReach === prop.name;
    flame.boost = MathUtils.damp(flame.boost, this.learned ? BRIGHT.hers : near ? BRIGHT.near : 1, 7, seconds);

    this.waited += seconds;
    if (!this.learned && this.waited >= EVERY) {
      this.waited = 0;
      prop.nudge(near ? 2.2 : 1.5);
    }

    // The touch button does this job for thumbs.
    this.slip.hidden = this.learned || !near || !this.keys;
    if (this.slip.hidden) return;
    this.spot.copy(group.position).project(camera);
    // Off screen or behind the camera, when it looks out of the door.
    this.slip.hidden = Math.max(Math.abs(this.spot.x), Math.abs(this.spot.y), Math.abs(this.spot.z)) > 1;
    const x = ((this.spot.x + 1) / 2) * document.body.offsetWidth;
    const y = ((1 - this.spot.y) / 2) * document.body.offsetHeight;
    this.slip.style.transform = `translate(${x}px, ${y}px) translate(-50%, -135%) rotate(-2deg)`;
  }
}
