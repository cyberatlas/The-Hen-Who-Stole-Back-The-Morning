import * as THREE from 'three/webgpu';
import { AHEAD, Beak, placeToPutDown, type Fixture, type Peck } from '../core/beak';
import type { Ground, Perch, Solid, Spot } from '../core/collide';
import { PeckPress } from '../core/hold';
import type { Push } from '../core/input';
import type { GameState } from '../core/testMode';
import { Broody, type Attraction, type Seat } from './broody';
import { seeded, shiftGrain } from './craft';
import { CHOSEN, designs } from './designs';
import { Hopper } from './hop';
import { buildMaudeForRoom, type Puppet } from './maude';
import { BALK_POSES, effortAt, maudePose, PECK_LANDS, PECK_POSES, Poser, type PeckAim } from './poses';
import type { Prop } from './prop';
import { mayStop, scratchFrame, sweeps } from './scratch';
import { Stepper } from './stepper';
import { turnBetween, Walker } from './walk';

/** The top of the floorboards. */
export const FLOOR_HEIGHT = 0.07;

/** Light bounced off a card, held near her on the camera's side so she never turns into a dark blob. */
const BOUNCE = { color: 0xffb794, strength: 2, reach: 3, out: 1.25, height: 0.43 };
/** In the snow it is held higher and dimmer, or it would shine on the ground instead of on her. */
const BOUNCE_OUTSIDE = { strength: 1, height: 1.25 };

/** From how far away something she could carry catches her eye, and how far she turns her head for it. */
const NOTICES = 2.1;
const NECK_TURN = 1.1;

/** What she carries meets a closed door before her beak does, so she stops this much further back. */
const CLONK = { back: 0.16, strength: 4.2 };
/** Then she turns to the player, a little to one side so the lantern shows, after this many poses. */
const APPEAL = { after: 4, aside: 0.45 };

/** Scratching, she works a little in front of her middle. */
const SCRATCHES_AHEAD = 0.1;

/** One foot's worth of snow: where it came from, which way she faces and with which foot. */
export interface Kicked {
  spot: Spot;
  heading: number;
  foot: 'right' | 'left';
}

/** How far from facing the camera she may settle down, in radians. */
const SIDE_ON = 1.1;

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
  private readonly beak: Beak;
  private pecking: { peck: Peck; aim: PeckAim; startedAt: number; landed: boolean } | null = null;
  /** The pose in which something refused her, while she is still working out why. */
  private balkedAt: number | null = null;
  /** What she has put down is in her way, until she picks it up again. */
  private readonly standing = new Map<Prop, Solid>();
  private readonly grip = new THREE.Vector3();
  private hop = 0;
  private pecked: Peck['kind'] | null = null;
  /** What her last peck worked, and what she put down or used up last. */
  lastUsed: Fixture | null = null;
  lastHeld: string | null = null;
  private readonly hopper: Hopper;
  private readonly press = new PeckPress();
  /** The pose in which she began to scratch, or null. */
  private scratchedFrom: number | null = null;
  /** The player still holds the button that made her begin. */
  private scratched = false;
  private kicked: Kicked | null = null;
  /** The player has let go, or walks on: she stops as soon as both feet are down. */
  private tired = false;
  /** Finds a place near her that is meant to be dug, which she then shuffles up to. */
  digsAt: (from: Spot) => Spot | null = () => null;
  /** While she sits on something, and until she has got up from it. */
  private broody: Broody | null = null;

  constructor(
    start: { x: number; z: number; heading: number },
    private readonly ground: Ground,
    private readonly up: { x: number; z: number },
    private readonly props: Prop[] = [],
    fixtures: Fixture[] = [],
    /** Runs as she jumps off something she had hopped onto. */
    left: (perch: Perch) => void = () => {},
  ) {
    this.puppet = buildMaudeForRoom(designs.find(({ id }) => id === CHOSEN)!);
    this.poser = new Poser(this.puppet);
    this.walker = new Walker(start, start.heading, ground, up);
    this.hopper = new Hopper(this.walker, ground, left);
    this.beak = new Beak(props, fixtures);
    this.pose();
    this.place();
  }

  /** Sets her down somewhere else at once. */
  stand(spot: { x: number; z: number }, heading: number): void {
    this.broody = null;
    this.scratchedFrom = null;
    this.press.forget();
    this.hopper.drop();
    this.walker.spot = spot;
    this.walker.heading = heading;
    this.pose();
    this.place();
  }

  /** Sits her on something round. `leapt` runs as she jumps off it. */
  sitOn(seat: Seat, leapt: () => void = () => {}): void {
    this.broody = new Broody(seat, leapt);
    this.followBroody();
    this.pose();
    this.place();
  }

  /** Gets her up, if she is sitting. The player takes over once she is on the floor. */
  getUp(): void {
    this.broody?.rise();
  }

  /** Something to look up at from her seat. */
  watch(who: Attraction | null): void {
    this.broody?.watch(who);
  }

  /** Freezes her getting up at a time, so a screenshot can be taken of it. Below zero she sits. */
  holdRise(seconds: number): void {
    this.broody?.hold(seconds);
    this.followBroody();
    this.pose();
    this.place();
  }

  /** True when the player can walk her about. */
  get free(): boolean {
    return this.broody?.free ?? true;
  }

  /** Ground covered on her own feet since the start. */
  get travelled(): number {
    return this.walker.travelled;
  }

  /**
   * `wantsPeck` and `wantsHop` are true on the frame the player presses the button, and
   * `holdsPeck` for as long as it stays down.
   */
  update(push: Push, seconds: number, wantsPeck = false, wantsHop = false, holdsPeck = false): void {
    if (this.broody) {
      this.broody.update(wantsPeck || wantsHop || Math.hypot(push.x, push.y) > 0.01, seconds);
      this.followBroody();
      if (!this.free) {
        push = { x: 0, y: 0 };
        wantsPeck = false;
        wantsHop = false;
      }
    }

    const { peck, hold } = this.press.update(wantsPeck, holdsPeck, seconds, () => this.mayScratch && this.putsDown());
    wantsPeck = peck;
    this.minds(hold, Math.hypot(push.x, push.y) > 0.01);
    // Once her beak has landed she is free to peck again.
    if (wantsPeck && this.scratchedFrom === null && !this.hopper.airborne && (!this.pecking || this.pecking.landed)) this.startPeck();
    if (wantsHop) this.hopper.ask();
    if (this.free && this.hopper.update(push, this.pecking !== null && !this.pecking.landed, seconds)) {
      this.balkedAt = null;
      this.pecking = null;
      this.scratchedFrom = null;
      this.stepper.hurry();
    }
    this.holdOut();
    // Walking off is an answer too.
    if (Math.hypot(push.x, push.y) > 0.01) this.balkedAt = null;

    const target = this.pecking && !this.pecking.landed ? whereTo(this.pecking.peck) : null;
    if (target) this.walker.lunge(target.spot, AHEAD + (this.refused(this.pecking!.peck) ? CLONK.back : 0), seconds);
    else if (this.scratchedFrom !== null) this.standToScratch(seconds);
    // She plants her feet for a peck.
    else if (this.free && !this.hopper.carried) this.walker.move(this.pecking && !this.pecking.landed ? { x: 0, y: 0 } : push, seconds);

    if (this.balkedAt !== null && !this.hopper.carried && this.stepper.pose - this.balkedAt >= APPEAL.after) {
      this.walker.turnTo(Math.atan2(-this.up.x, -this.up.z) - APPEAL.aside, seconds);
    }

    if (this.hopper.sitting) this.faceThePlayer(seconds);

    const newPose = this.stepper.tick(seconds);
    if (newPose) {
      this.movePeckOn();
      this.scratchOn();
      this.pose();
    }
    if (newPose || !this.stepsPosition) this.place();

    this.puppet.joints.beakTip.updateWorldMatrix(true, false);
    // A little behind the tip, so the beak closes on it.
    this.puppet.joints.beakTip.localToWorld(this.grip.set(0, 0.005, -0.05));
    for (const prop of this.props) prop.update(seconds, newPose, { grip: this.grip, spot: this.walker.spot, heading: this.walker.heading });
  }

  /** What a peck from here would pick up. What is hinted at is always what happens. */
  get inReach(): string | null {
    return this.pecking || this.scratchedFrom !== null || !this.free || this.hopper.airborne ? null : (this.beak.wouldTake(this.walker.spot)?.name ?? null);
  }

  /** True when a peck here would work something, such as the latch. */
  get atFixture(): boolean {
    return !this.pecking && this.scratchedFrom === null && this.free && !this.hopper.airborne && this.beak.fixtureInReach(this.walker.spot) !== null;
  }

  /** What a hop from here, pushed this way, would take her onto. */
  hopInReach(push: Push): string | null {
    return this.free ? (this.hopper.inReach(push)?.name ?? null) : null;
  }

  /** What she stands on up there, or null on the floor. */
  get perch(): Perch | null {
    return this.hopper.perch;
  }

  get airborne(): boolean {
    return this.hopper.airborne;
  }

  /** True once after each hop, as both feet come down. */
  takeLanding(): boolean {
    return this.hopper.takeLanding();
  }

  /** Where her claws are at work, for as long as she scratches, or null. */
  get scratching(): Spot | null {
    return this.scratchedFrom === null ? null : this.underClaw;
  }

  /** What one foot has just thrown behind her, once for each kick. */
  takeKick(): Kicked | null {
    const { kicked } = this;
    this.kicked = null;
    return kicked;
  }

  /** What a peck has just done, once for each peck. */
  takePeck(): Peck['kind'] | null {
    const { pecked } = this;
    this.pecked = null;
    return pecked;
  }

  get holding(): string | null {
    return this.beak.holding?.name ?? null;
  }

  /** Her real spot and speed, for the camera. It never follows the poses. */
  get motion(): { spot: { x: number; z: number }; velocity: { x: number; z: number }; heading: number } {
    const { spot, velocity, heading } = this.walker;
    return { spot, velocity, heading };
  }

  state(): GameState['maude'] {
    const { spot, heading, speed } = this.walker;
    const { x, z } = this.puppet.root.position;
    return {
      x: spot.x, y: this.floorAt(spot) + this.hopper.level, z: spot.z, heading, speed, pose: this.stepper.pose, drawn: { x, z },
      holding: this.holding, inReach: this.inReach, pecking: this.pecking !== null, scratching: this.scratchedFrom !== null, balking: this.balkedAt !== null,
      rising: this.broody?.beat ?? null,
      on: this.hopper.perch?.name ?? null, airborne: this.hopper.airborne, sitting: this.hopper.sitting,
    };
  }

  /** Her seat says where she is until she is off it. */
  private followBroody(): void {
    if (!this.broody) return;
    // Walking or pecking has already ended it, so her spot is her own again.
    if (this.broody.over) this.broody = null;
    else {
      this.walker.spot = this.broody.spot;
      this.walker.heading = this.broody.heading;
    }
  }

  private get underClaw(): Spot {
    const { spot, heading } = this.walker;
    return { x: spot.x + Math.sin(heading) * SCRATCHES_AHEAD, z: spot.z + Math.cos(heading) * SCRATCHES_AHEAD };
  }

  /** Not on top of something: there she sits, or stands on her toes. */
  private get mayScratch(): boolean {
    return this.free && !this.hopper.perch && !this.hopper.carried && !this.hopper.airborne;
  }

  private putsDown(): boolean {
    const { spot, heading } = this.walker;
    return this.beak.holding !== null && this.beak.choose(spot, heading, this.ground).kind === 'putDown';
  }

  /** Begins once for every hold, even as she walks. Walking on ends it, and standing still starts it again. */
  private minds(hold: boolean, pushed: boolean): void {
    if (!hold) this.scratched = false;
    else if (this.scratchedFrom === null && this.mayScratch && !this.pecking && this.balkedAt === null && !(this.scratched && pushed)) {
      this.scratched = true;
      this.scratchedFrom = this.stepper.pose + 1;
      this.stepper.hurry();
    }
    this.tired = !hold || pushed;
  }

  /** At a place that is meant to be dug she turns to it, and goes as near as she can. */
  private standToScratch(seconds: number): void {
    const place = this.digsAt(this.walker.spot);
    if (place) this.walker.lunge(place, SCRATCHES_AHEAD, seconds);
    else this.walker.move({ x: 0, y: 0 }, seconds);
  }

  private scratchOn(): void {
    if (this.scratchedFrom === null) return;
    const step = this.stepper.pose - this.scratchedFrom;
    if (this.tired && mayStop(step)) {
      this.scratchedFrom = null;
      return;
    }
    const foot = sweeps(step);
    if (foot) this.kicked = { spot: this.underClaw, heading: this.walker.heading, foot };
  }

  private startPeck(): void {
    const { spot, heading } = this.walker;
    const peck = this.beak.choose(spot, heading, this.ground);
    const height = (whereTo(peck)?.height ?? 0) - (this.floorAt(spot) - FLOOR_HEIGHT + this.hopper.level);
    const aim = height > 0.95 ? 'high' : height > 0.25 || peck.kind === 'putDown' ? 'low' : 'floor';
    this.balkedAt = null;
    this.stepper.hurry();
    this.pecking = { peck, aim, startedAt: this.stepper.pose + 1, landed: false };
  }

  private refused(peck: Peck): boolean {
    return peck.kind === 'use' && (peck.fixture.refuses?.(this.beak.holding) ?? false);
  }

  private movePeckOn(): void {
    if (this.balkedAt !== null && this.stepper.pose - this.balkedAt >= BALK_POSES) this.balkedAt = null;
    if (!this.pecking) return;
    const step = this.stepper.pose - this.pecking.startedAt;
    if (step >= PECK_LANDS && !this.pecking.landed) {
      this.pecking.landed = true;
      this.land(this.pecking.peck);
    }
    if (step >= PECK_POSES) this.pecking = null;
  }

  private land(peck: Peck): void {
    const before = this.beak.holding;
    if (this.refused(peck)) {
      this.props.find((prop) => prop === before)?.knock(this.walker.heading, CLONK.strength);
      this.balkedAt = this.stepper.pose;
      this.pecking = null;
    }
    this.beak.finish(peck);
    this.pecked = peck.kind;
    if (peck.kind === 'use') this.lastUsed = peck.fixture;
    if (before && !this.beak.holding) this.lastHeld = before.name;
    const after = this.beak.holding;
    const taken = this.props.find((prop) => prop === after && after !== before);
    if (taken) {
      taken.pickUp(this.walker.spot);
      this.clear(taken);
    }
    if (peck.kind === 'putDown') {
      this.leave(this.props.find((prop) => prop === peck.thing)!, peck.spot);
    }
    this.holdOut();
  }

  /** What she carries keeps her off walls. Up on something it hangs out over the edge instead. */
  private holdOut(): void {
    const { holding } = this.beak;
    this.walker.front = holding && !this.hopper.perch && !this.hopper.carried ? { ahead: AHEAD, radius: holding.radius } : null;
  }

  /** Puts a thing straight into her beak, wherever it was. */
  give(prop: Prop): void {
    this.clear(prop);
    this.beak.holding = prop;
    prop.pickUp(this.walker.spot);
    this.holdOut();
  }

  /** Somebody else brings a thing she has left behind, and stands it in front of her. */
  bring(prop: Prop): void {
    this.clear(prop);
    const { spot, heading } = this.walker;
    this.leave(prop, placeToPutDown(spot, heading, prop.radius, this.ground) ?? spot);
  }

  /** Stands a thing that isn't in her beak somewhere, where it is in her way. */
  setDown(prop: Prop, spot: { x: number; z: number }): void {
    this.clear(prop);
    this.leave(prop, spot);
  }

  private leave(prop: Prop, spot: { x: number; z: number }): void {
    prop.putDown(spot, this.floorAt(spot));
    const solid: Solid = { kind: 'circle', ...spot, radius: prop.radius };
    this.ground.solids.push(solid);
    this.standing.set(prop, solid);
  }

  /** It is no longer in her way. */
  private clear(prop: Prop): void {
    const solid = this.standing.get(prop);
    if (solid) this.ground.solids.splice(this.ground.solids.indexOf(solid), 1);
    this.standing.delete(prop);
  }

  private pose(): void {
    const { speed, travelled, heading } = this.walker;
    const extra = this.hopper.posture(this.stepper.pose, this.beak.holding !== null);
    const pose = this.broody?.pose(this.stepper.pose) ?? maudePose(this.stepper.pose, travelled, effortAt(speed), {
      carrying: this.beak.holding !== null,
      noticing: this.scratchedFrom === null ? this.noticing() : null,
      posture: extra?.posture,
      balk: this.balkedAt === null ? null : this.stepper.pose - this.balkedAt,
      scratch: this.scratchedFrom === null ? null : scratchFrame(this.stepper.pose - this.scratchedFrom, this.beak.holding !== null),
      peck: this.pecking && { aim: this.pecking.aim, step: this.stepper.pose - this.pecking.startedAt },
    });
    this.poser.show(pose);
    this.hop = pose.hop - (extra?.sink ?? 0);
    // Turning is part of the pose, so it steps.
    this.puppet.root.rotation.y = heading;
    // Standing still she is left alone, or she would seem to crawl with static.
    if (speed > 0 || this.stepper.pose % 6 === 0) shiftGrain(this.grain);
  }

  /** Her head turns towards something she could carry, if it is not behind her. */
  private noticing(): number | null {
    const { spot, heading } = this.walker;
    const thing = this.beak.inReach(spot, NOTICES);
    if (!thing) return null;
    const turn = turnBetween(heading, Math.atan2(thing.spot.x - spot.x, thing.spot.z - spot.z));
    return Math.abs(turn) < 2 ? Math.max(-NECK_TURN, Math.min(NECK_TURN, turn)) : null;
  }

  private floorAt(spot: { x: number; z: number }): number {
    return this.ground.height?.(spot) ?? FLOOR_HEIGHT;
  }

  /** Sits side on or better, turning as little as she can. With her back to the player, the joke is lost. */
  private faceThePlayer(seconds: number): void {
    const out = this.hopper.facesOut;
    if (out !== undefined) {
      this.walker.turnTo(out, seconds);
      return;
    }
    const camera = Math.atan2(-this.up.x, -this.up.z);
    const turned = turnBetween(camera, this.walker.heading);
    if (Math.abs(turned) > SIDE_ON) this.walker.turnTo(camera + Math.sign(turned) * SIDE_ON, seconds);
  }

  /** Holds the card above what stands under it. Close to a surface, its light would burn a white spot. */
  private liftOver(spot: { x: number; z: number }): number {
    const near = 0.8;
    return (this.ground.perches ?? []).reduce((lift, { x, z, height }) => {
      const away = Math.max(0, Math.hypot(spot.x - x, spot.z - z) - 0.5);
      return Math.max(lift, height * THREE.MathUtils.smoothstep(near - away, 0, near));
    }, 0);
  }

  private place(): void {
    const { x, z } = this.walker.spot;
    const { level } = this.hopper;
    const floor = this.floorAt({ x, z });
    this.puppet.root.position.set(x, floor + level + this.hop, z);
    const outdoors = this.ground.outdoors?.({ x, z }) ?? 0;
    this.bounce.intensity = THREE.MathUtils.lerp(BOUNCE.strength, BOUNCE_OUTSIDE.strength, outdoors);
    const light = { x: x - this.up.x * BOUNCE.out, z: z - this.up.z * BOUNCE.out };
    const height = THREE.MathUtils.lerp(BOUNCE.height, BOUNCE_OUTSIDE.height, outdoors) + Math.max(level, this.liftOver(light));
    this.bounce.position.set(light.x, floor + height, light.z);
  }
}

/** Where a peck is aimed: the spot, and the height of what her beak meets there. */
function whereTo(peck: Peck): { spot: { x: number; z: number }; height: number } | null {
  switch (peck.kind) {
    case 'pickUp': return { spot: peck.thing.spot, height: peck.thing.gripHeight };
    case 'use': return { spot: peck.fixture.spot, height: peck.fixture.gripHeight };
    case 'putDown': return { spot: peck.spot, height: 0 };
    case 'nothing': return null;
  }
}
