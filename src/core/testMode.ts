import type { CrossingState } from '../rooms/stubble/crossing';
import type { MorningName } from '../story/mornings';

export interface GameState {
  ready: boolean;
  /** Where Maude is: `coop` or `yard`. */
  room: string;
  backend: 'webgpu' | 'webgl2';
  /** Frames drawn since the start. */
  frame: number;
  camera: { x: number; y: number; z: number };
  /** Where Maude is on screen: 0, 0 is the middle and 1 is an edge. */
  maudeOnScreen: { x: number; y: number };
  lamp: { x: number; y: number; z: number; intensity: number };
  /** Where the top of its handle is. */
  lantern: { x: number; y: number; z: number; intensity: number };
  maude: {
    x: number; y: number; z: number; heading: number; speed: number;
    /** The number of the pose on show. */
    pose: number;
    /** Where she is drawn, which trails her real spot when her position is stepped. */
    drawn: { x: number; z: number };
    /** The name of what is in her beak. */
    holding: string | null;
    /** The name of what she could pick up from here. */
    inReach: string | null;
    pecking: boolean;
    /** True while she scratches at the ground. */
    scratching: boolean;
    /** The step of getting up off her potato, or null once she is up. */
    rising: string | null;
    /** True while she works out why something refused her. */
    balking: boolean;
    /** The name of what she has hopped onto, or null on the floor. */
    on: string | null;
    airborne: boolean;
    /** True once she has kept still on something round. */
    sitting: boolean;
  };
  /** How many footprints she has left in the snow. */
  footprints: number;
  /** Hollows in the snow, how far her feet are down in one now, and the silly things that have turned up. */
  digging: { hollows: number; down: number; found: string[]; flying: number };
  /** Her footsteps: their style, how many steps and landings could be heard, and on what ground the last one fell. */
  steps: { style: string; heard: number; landings: number; last: string | null };
  door: {
    /** True once she can walk through. */
    open: boolean;
    /** How far it has turned on its hinges, in radians. */
    angle: number;
    /** 0 is the usual camera, 1 is the view out over the farm. */
    outlook: number;
  };
  fog: { near: number; far: number };
  reginald: {
    /** The step of his scene that is playing, or null when he is only standing there. */
    beat: string | null;
    /** The number of the pose on show; 12 a second. */
    pose: number;
    /** The words on his card. */
    words: string[];
    /** How many of his sounds could be heard. */
    heard: number;
  };
  aunties: {
    /** Who has the card: `dot`, `fern`, `pearl`, or null. */
    speaker: string | null;
    words: string[];
  };
  music: {
    /** The part of the game whose tune is on. */
    place: string;
    /** The tune in hand, or null while it is still being made. */
    tune: string | null;
    /** True while it can be heard. */
    playing: boolean;
  };
  /** How much of the picture is still the title's: 1 before the first tap, 0 once the camera is in the coop. */
  title: number;
  /** True while the camera out of doors looks back at the coop. */
  looksHome: boolean;
  /** The last small noises that could be heard, oldest first. */
  noises: string[];
  /** How warm Maude is, from 0, frozen, to 1. */
  warmth: number;
  /** How often she has been carried back. */
  rescues: number;
  /** The painted eggs: whose is open and whether a tap would shut it, what she has found and put on the shelf, and how many windows shine. */
  mornings: { open: string | null; ready: boolean; found: string[]; shelved: string[]; lit: number };
  yard: {
    /** How well the oil jar can be seen, from 0 to 1. */
    oilSeen: number;
    /** How warm the truck's hood is, from 0 to 1. */
    hood: number;
    /** The porch lamp: `empty`, `filled` or `lit`. */
    lamp: string;
    /** How many of the gold handprints have come out. */
    prints: number;
    /** True while the slip at the end of the chapter shows. */
    ended: boolean;
    /** Where Soot is: on the `steps`, on the way, or on the `hood`. */
    soot: string;
    /** The words on his card. */
    words: string[];
  };
  /** The shadow on the bedsheet: how many times bigger than the rake it is, or 0 without one. `hen` is the same for Maude's own. */
  monster: { size: number; unmasked: boolean; hen: number; giant: boolean };
  wick: { state: string; words: string[]; x: number; z: number };
}

export interface TestTools {
  state(): GameState;
  /** Opens a painted egg, as if she had just found it. */
  recall(name: MorningName): void;
  /** Starts Reginald's crow. */
  crow(): boolean;
  /** Has the Aunties tell Maude about the porch lamp. With `?opening=1` they do it by themselves. */
  greet(): void;
  /** Freezes Reginald's scene at a number of seconds, with the camera already on him. */
  holdCrow(seconds: number): void;
  /** Opens the coop door and stands Maude somewhere, with the camera already there. */
  stand(x: number, z: number, heading: number): void;
  /** With `?opening=1`: freezes Maude at a number of seconds into getting up. Below zero she sits. */
  holdRise(seconds: number): void;
  /** Where things are in Chapter 2's field, or null on the farm. */
  field(): CrossingState | null;
  /** Stands Maude somewhere in the field. */
  standInField(x: number, z: number): void;
  /** Puts her in the coop as if she had just finished Chapter 2. */
  comeHome(): void;
  /** Stops the clock, to photograph a moment. `skip` still works. */
  pause(on: boolean): void;
  /** Draws two pictures, and `frame` goes up by two. Once paused, the game draws only when asked. */
  draw(): void;
  /** Plays this many seconds at once, without drawing them. Everything happens in its usual order. */
  skip(seconds: number): void;
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __game?: TestTools;
  }
}

export function exposeGame(tools: TestTools): void {
  window.__game = tools;
}
