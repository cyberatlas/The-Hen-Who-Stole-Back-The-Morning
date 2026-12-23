export interface Params {
  /** `?test=1`: expose the game state and hold the flicker still. */
  test: boolean;
  /** `?debug=1`: show which graphics path is running. */
  debug: boolean;
  /** `?webgl=1`: skip WebGPU, to compare the two paths on one device. */
  webgl: boolean;
  /** `?compare=1`: a button that switches Maude between smooth and stepped movement. */
  compare: boolean;
}

export function readParams(search: string): Params {
  const query = new URLSearchParams(search);
  const on = (name: string) => query.get(name) === '1';
  return { test: on('test'), debug: on('debug'), webgl: on('webgl'), compare: on('compare') };
}
