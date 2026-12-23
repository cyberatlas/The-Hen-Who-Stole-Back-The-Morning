export interface GameState {
  ready: boolean;
  room: string;
  backend: 'webgpu' | 'webgl2';
  /** Frames drawn since the start. */
  frame: number;
  camera: { x: number; y: number; z: number };
  lamp: { x: number; y: number; z: number; intensity: number };
  /** Where the top of its handle is. */
  lantern: { x: number; y: number; z: number; intensity: number };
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
