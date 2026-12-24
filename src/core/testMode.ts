export interface GameState {
  ready: boolean;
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
    x: number; z: number; heading: number; speed: number;
    /** The number of the pose on show. */
    pose: number;
    /** Where she is drawn, which trails her real spot when her position is stepped. */
    drawn: { x: number; z: number };
    /** The name of what is in her beak. */
    holding: string | null;
    /** The name of what she could pick up from here. */
    inReach: string | null;
    pecking: boolean;
    /** True while she works out why something refused her. */
    balking: boolean;
  };
  door: {
    /** True once she can walk through. */
    open: boolean;
    /** How far it has turned on its hinges, in radians. */
    angle: number;
    /** 0 is the usual camera, 1 is the view out over the farm. */
    outlook: number;
  };
  fog: { near: number; far: number };
}

declare global {
  interface Window {
    /** Present only with `?test=1`. */
    __game?: { state(): GameState };
  }
}

export function exposeState(state: () => GameState): void {
  window.__game = { state };
}
