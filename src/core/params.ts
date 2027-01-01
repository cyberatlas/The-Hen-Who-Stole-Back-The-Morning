export interface Params {
  /** `?test=1`: expose the game state and hold the flicker still. */
  test: boolean;
  /** `?opening=1`: play the opening in test mode too, which otherwise starts with Maude up and about. */
  opening: boolean;
  /** `?field=1`: start in Chapter 2's field, without the title or Chapter 1. */
  field: boolean;
  /** `?home=1`: start in the coop, just back from Chapter 2, as the Aunties begin their tale. */
  home: boolean;
  /** `?eggs=1`: start in the coop with every painted egg found and none on the shelf yet. */
  eggs: boolean;
  /** `?debug=1`: show which graphics path is running, and the sound's state. */
  debug: boolean;
  /** `?webgl=1`: skip WebGPU, to compare the two paths on one device. */
  webgl: boolean;
  /** A button that switches Maude between smooth and stepped movement. On in every preview, or with `?compare=1`. */
  compare: boolean;
  /** True on the preview of a pull request, and never in the public game. */
  preview: boolean;
}

export function readParams(search: string, path = ''): Params {
  const query = new URLSearchParams(search);
  const preview = path.includes('/pr-preview/');
  const on = (name: string) => query.get(name) === '1';
  return { test: on('test'), opening: on('opening') || !(on('test') || on('field') || on('home') || on('eggs')), field: on('field'), home: on('home'), eggs: on('eggs'), debug: on('debug'), webgl: on('webgl'), compare: on('compare') || preview, preview };
}
