import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import type { Sound } from '../../core/sound';
import { rise } from './layout';

const COUNT = 260;
/** The box around the egg that the flakes blow through. */
const ROOM = { wide: 13, high: 4.4, deep: 11 };
/** Units a second at full strength, and how fast they sink in still air. */
const SPEED = 9;
const SINKS = 0.38;
/** As loud as it gets. Well under everybody's voices. */
const LOUD = 0.16;

/** The wind: torn paper snow that flies past, and a rushing in the ears. Both die down while Maude keeps still. */
export class Wind {
  readonly flakes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.013, 8), new THREE.MeshBasicMaterial({ color: 0xc4c4e4, side: THREE.DoubleSide, transparent: true }), COUNT);
  private readonly at: { x: number; y: number; z: number; turn: number; own: number }[];
  private readonly piece = new THREE.Object3D();
  private strength = 0.6;
  private time = 0;
  private air: { context: AudioContext; volume: GainNode; tone: BiquadFilterNode } | null = null;

  constructor(private readonly sound: Pick<Sound, 'live'>) {
    const rand = seeded(611);
    this.at = Array.from({ length: COUNT }, () => ({ x: (rand() - 0.5) * ROOM.wide, y: rand() * ROOM.high, z: (rand() - 0.5) * ROOM.deep, turn: rand() * 6, own: 0.7 + rand() * 0.6 }));
    this.flakes.frustumCulled = false;
  }

  /** `wanted` from 0 to 1. `clears` takes the snow out of the air in the morning. */
  update(wanted: number, clears: number, middle: { x: number; z: number }, seconds: number): void {
    this.time += seconds;
    this.strength = THREE.MathUtils.damp(this.strength, wanted, wanted > this.strength ? 5 : 1.8, seconds);
    const { strength } = this;
    this.flakes.visible = clears < 1;
    (this.flakes.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - clears);
    for (const [i, flake] of this.at.entries()) {
      const sway = Math.sin(this.time * 1.3 * flake.own + flake.turn);
      flake.x += (strength * SPEED * flake.own + sway * 0.16) * seconds;
      flake.z += strength * SPEED * 0.12 * sway * seconds;
      flake.y -= (SINKS * flake.own + strength * 0.5) * seconds;
      if (flake.x > ROOM.wide / 2) flake.x -= ROOM.wide;
      if (flake.y < 0) flake.y += ROOM.high;
      const [x, z] = [flake.x + middle.x, flake.z + middle.z];
      this.piece.position.set(x, rise(x, z) + flake.y, z);
      // Right in front of the camera one flake would be as big as a hen.
      const near = THREE.MathUtils.smoothstep(4.5 - flake.z, 0.4, 2);
      // In a wind each flake is drawn out into a streak.
      this.piece.scale.set((1 + strength * 6) * near, near, near);
      this.piece.rotation.set(0, 0, -strength * 0.12);
      this.piece.updateMatrix();
      this.flakes.setMatrixAt(i, this.piece.matrix);
    }
    this.flakes.instanceMatrix.needsUpdate = true;
    this.blow();
  }

  private blow(): void {
    const { live } = this.sound;
    if (!live) return;
    if (this.air?.context !== live) this.air = this.open(live);
    const { volume, tone } = this.air;
    const howl = 0.85 + 0.15 * Math.sin(this.time * 0.9) * Math.sin(this.time * 0.37);
    volume.gain.setTargetAtTime(LOUD * this.strength ** 1.4 * howl, live.currentTime, 0.12);
    tone.frequency.setTargetAtTime(320 + 620 * this.strength * howl, live.currentTime, 0.2);
  }

  private open(context: AudioContext): NonNullable<Wind['air']> {
    const length = context.sampleRate * 5;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    const rand = seeded(907);
    for (let i = 0; i < length; i++) samples[i] = rand() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const tone = context.createBiquadFilter();
    tone.type = 'bandpass';
    tone.Q.value = 0.7;
    const volume = context.createGain();
    volume.gain.value = 0;
    source.connect(tone).connect(volume).connect(context.destination);
    source.start();
    return { context, volume, tone };
  }
}
