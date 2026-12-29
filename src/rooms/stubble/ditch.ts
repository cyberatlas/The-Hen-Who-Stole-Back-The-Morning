import * as THREE from 'three/webgpu';
import type { Solid, Spot } from '../../core/collide';
import { halo } from '../../light/glow';
import { Prop } from '../../puppet/prop';
import { softShadow } from '../yard/tracks';
import type { DitchPlan } from './ditchLayout';
import { Course, DitchLight, HALF_WIDTH } from './ditchLight';
import { buildFrog, buildIce, buildMat, buildStraw, DitchSnow, IceGlow, standing, STRAW_HEIGHT } from './ditchShapes';

/** What one kick clears, as seconds of scratching. */
const KICK = 0.21;
/** How near the ice has to be before she shuffles up to it to dig. */
const DRAWS = 0.5;
/** Lit ice keeps her as warm as her lantern does from this near. */
const WARMS = 1.6;
/** Seconds the frog stays awake for. */
const AWAKE = 1.7;

/**
 * The frozen ditch. A lantern left at one end shines along it as far as the ice is clear.
 * It lies on flat snow at height 0 and belongs to no room: put `group` in the scene, `straw`
 * among the props and `solids` in the ground, tell it about every kick, and call `update`.
 */
export class Ditch {
  readonly group = new THREE.Group();
  /** The bundle that is stuck in it. It goes into the scene by itself, as Maude can carry it off. */
  readonly straw: Prop;
  readonly strawGroup = buildStraw();
  readonly course: Course;
  readonly light: DitchLight;
  /** Nothing to bump into but the straw, until she has pulled it out. */
  readonly solids: Solid[] = [];
  private readonly snow: DitchSnow;
  private readonly glow: IceGlow;
  private readonly tip = halo(1.5, 0);
  private readonly hazes: { along: number; sprite: THREE.Sprite }[] = [];
  private readonly frog = buildFrog();
  private readonly shadow = softShadow();
  private readonly strawAt: Spot;
  private frogSaw: number | null = null;
  private pulled = false;
  private glimmer = 0;
  private glimmerAt = 0;

  constructor(private readonly plan: DitchPlan) {
    this.course = new Course(plan.course);
    this.light = new DitchLight(this.course, plan.drifts);
    this.snow = new DitchSnow(this.course);
    this.glow = new IceGlow(this.course);

    const straw = this.strawGroup;
    const { x, z, way } = this.course.at(plan.plug);
    this.strawAt = { x, z };
    straw.position.set(x, STRAW_HEIGHT - 0.04, z);
    straw.rotation.y = 0.4;
    this.straw = new Prop({ name: 'straw', group: straw, height: STRAW_HEIGHT - 0.03, radius: 0.18 });
    this.solids.push({ kind: 'circle', x, z, radius: 0.18 });
    this.shadow.scale.setScalar(0.34);

    const mat = buildMat();
    mat.position.x = plan.course[0].x + plan.mat.x;
    mat.position.z = plan.course[0].z + plan.mat.z;
    const frog = this.course.beside(plan.frog, -0.08);
    this.frog.group.position.set(frog.x, 0.04, frog.z);
    this.frog.group.rotation.y = Math.atan2(way.x, way.z) + 2.6;
    this.frog.group.scale.setScalar(1.15);
    // Haze over the lit ice, so the banks seem to catch it.
    for (let along = 0.7; along < this.course.long; along += 1.5) {
      const sprite = halo(2, 0);
      const at = this.course.at(along);
      sprite.position.set(at.x, 0.2, at.z);
      this.hazes.push({ along, sprite });
    }
    this.group.add(buildIce(this.course), this.glow.mesh, this.snow.mesh, this.shadow, mat, this.frog.group, this.tip, ...this.hazes.map(({ sprite }) => sprite));
    this.show(1);
  }

  /** True once she has had the straw out. */
  get freed(): boolean {
    return this.pulled;
  }

  /** She pulled it out on an earlier visit. Whoever has the props stands it somewhere. */
  free(): void {
    this.pulled = true;
    this.solids.length = 0;
  }

  /** Somewhere off the ice to stand it, if she left with it in her beak. */
  get strawAside(): Spot {
    return this.course.beside(this.plan.plug, HALF_WIDTH + 0.5);
  }

  /** One kick of her foot. True if any snow flew. */
  kick(at: Spot): boolean {
    return this.light.scratch(at, KICK);
  }

  /** Snow on the ice near her, for Hen.digsAt. */
  digsAt = (from: Spot): Spot | null => {
    const { along, away } = this.course.nearest(from);
    if (away > HALF_WIDTH + DRAWS) return null;
    for (let step = 0; step <= DRAWS; step += 0.1) {
      for (const way of [-1, 1]) if (this.light.isShown(along + way * step) && this.light.deepAt(along + way * step) > 0.3) return this.course.at(along + way * step);
    }
    return null;
  };

  /** How much the banks lift her above the flat snow. */
  height(spot: Spot): number {
    return standing(this.light, spot);
  }

  /** Whether this is bare ice, and not snow. */
  isBare(spot: Spot): boolean {
    const { along, away } = this.course.nearest(spot);
    return away < HALF_WIDTH - 0.04 && this.light.isShown(along) && this.light.deepAt(along) < 0.3;
  }

  /** True beside lit ice. It keeps her company, and as warm as the lantern would. */
  warms(spot: Spot): boolean {
    const { along, away } = this.course.nearest(spot);
    return away < WARMS && (this.light.isLit(along) || this.light.isLit(along - WARMS) || this.light.isLit(along + WARMS));
  }

  /** Where the light has got to. */
  get reached(): Spot {
    return this.course.at(this.light.to);
  }

  /** What stops it: snow, the straw, no lantern, or nothing. */
  get stoppedBy(): 'dark' | 'snow' | 'straw' | null {
    const { light } = this;
    if (light.glow === 0) return 'dark';
    if (light.through) return null;
    return this.plugs.some((plug) => Math.abs(plug - light.to) < 0.35) ? 'straw' : 'snow';
  }

  /** The straw blocks the light wherever it stands in the ditch. */
  private get plugs(): number[] {
    if (!this.pulled) return [this.plan.plug];
    if (!this.straw.left) return [];
    const { along, away } = this.course.nearest(this.straw.spot);
    // At the very end it stands beside the light, not in it.
    return away < HALF_WIDTH && along < this.course.long - 0.15 ? [along] : [];
  }

  /** `lantern` is hers. `level` is how high its flame burns, 1 at rest. */
  update(lantern: Prop, holding: string | null, seconds: number, level = 1): void {
    if (!this.pulled && holding === this.straw.name) {
      this.pulled = true;
      this.solids.length = 0;
    }
    this.light.update(lantern.left ? lantern.spot : null, this.plugs, seconds);
    // Carried past, it shines in a little already: that is how a player finds out what the ice is for.
    const at = lantern.left ? null : this.light.glimmers(lantern.spot);
    if (at !== null) this.glimmerAt = at;
    this.glimmer = Math.min(1, Math.max(0, this.glimmer + (at === null ? -seconds : seconds) / 0.35));
    if (this.frogSaw === null && this.light.isLit(this.plan.frog)) this.frogSaw = 0;
    else if (this.frogSaw !== null) this.frogSaw += seconds;
    this.show(level);
  }

  private show(level: number): void {
    const { light } = this;
    this.snow.update(light);
    if (light.glow > 0 || this.glimmer === 0) this.glow.update(light, level);
    else this.glow.update({ from: this.glimmerAt - 0.7, to: this.glimmerAt + 0.7, glow: this.glimmer * 0.6, course: this.course }, level);
    const { x, z } = this.reached;
    this.tip.position.set(x, 0.16, z);
    this.tip.material.opacity = 0.5 * light.glow * level;
    for (const { along, sprite } of this.hazes) {
      sprite.material.opacity = light.isLit(along) ? 0.2 * light.glow * level : 0;
      sprite.visible = sprite.material.opacity > 0;
    }
    const { spot } = this.straw;
    this.shadow.visible = !this.pulled || this.straw.left;
    this.shadow.position.set((this.pulled ? spot : this.strawAt).x, 0.045, (this.pulled ? spot : this.strawAt).z);
    this.frog.look(this.frogSaw !== null && this.frogSaw > 0.35 && this.frogSaw < AWAKE);
  }
}
