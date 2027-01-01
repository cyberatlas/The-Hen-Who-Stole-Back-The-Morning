import { MathUtils, Vector3 } from 'three/webgpu';
import type { Shot } from './outlook';

/** Seconds to get there, stay and come back. */
const THERE = 1.9;
const STAY = 3.6;
const BACK = 1.9;

/** The camera turns to show something once, and then comes back to her. She can walk about meanwhile. */
export class Glance {
  private seconds: number | null = null;

  /** Where it looks from, and at what. A narrow screen needs to stand further back. */
  constructor(private readonly from: Vector3, private readonly at: Vector3) {}

  start(): void {
    this.seconds ??= 0;
  }

  /** It has been seen already. */
  skip(): void {
    this.seconds = THERE + STAY + BACK;
  }

  update(seconds: number): void {
    if (this.seconds !== null) this.seconds += seconds;
  }

  /** 0 is the usual shot, 1 is the whole of this one. */
  get amount(): number {
    const { seconds } = this;
    if (seconds === null) return 0;
    return MathUtils.smootherstep(seconds, 0, THERE) * (1 - MathUtils.smootherstep(seconds, THERE + STAY, THERE + STAY + BACK));
  }

  blend(usual: Shot, aspect: number): Shot {
    const { amount } = this;
    if (amount === 0) return usual;
    const further = Math.min(1.45, Math.max(1, 1.3 / aspect));
    const position = this.at.clone().lerp(this.from, further);
    return { ...usual, position: usual.position.clone().lerp(position, amount), target: usual.target.clone().lerp(this.at, amount) };
  }
}
