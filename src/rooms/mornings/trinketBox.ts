import * as THREE from 'three/webgpu';
import { seeded } from '../../core/random';
import type { MorningName } from '../../story/mornings';
import { Cutter, type Point } from './paperCuts';

/** What an opened egg is made of: limewood, turned thin, with printed paper glued into the lid. */

function finish(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Wood with its grain running up and down, for anything about a unit across. */
export function limewood(color: string, seed = 11): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ink = canvas.getContext('2d')!;
  const rand = seeded(seed);
  ink.fillStyle = color;
  ink.fillRect(0, 0, size, size);
  // Year rings, cut along: each wanders a little, and comes back to where it began so that the sheet can repeat.
  for (let i = 0; i < 90; i++) {
    const [x, sway, turn] = [rand() * size, 3 + rand() * 12, rand() * 6.3];
    ink.strokeStyle = `rgb(70 38 34 / ${5 + rand() * 15}%)`;
    ink.lineWidth = 0.8 + rand() * 5;
    for (const over of [-size, 0, size]) {
      ink.beginPath();
      for (let y = 0; y <= size; y += 32) ink.lineTo(x + over + Math.sin((y / size) * Math.PI * 2 + turn) * sway, y);
      ink.stroke();
    }
  }
  for (let i = 0; i < 5200; i++) {
    ink.fillStyle = rand() < 0.55 ? 'rgb(66 36 34 / 16%)' : 'rgb(255 236 222 / 15%)';
    ink.fillRect(rand() * size, rand() * size, 0.8 + rand(), 8 + rand() * 46);
  }
  return finish(canvas);
}

type Stamp = { paper: string; ink: string; other: string; print: (cutter: Cutter, x: number, y: number, tint: string, i: number) => void };

const stamps: Record<MorningName, Stamp> = {
  // Fish.
  soot: { paper: '#8a9db4', ink: '#566e8a', other: '#b9c6d4', print: (cutter, x, y, tint, i) => {
    const way = i % 2 ? 1 : -1;
    cutter.feather(x - way * 0.06, y, 0.13, 0.065, way > 0 ? 0 : Math.PI, 0, tint, 0);
    cutter.cut([[x - way * 0.035, y], [x - way * 0.085, y + 0.03], [x - way * 0.085, y - 0.03]], tint, 0);
  } },
  // Little suns, or they would be if anybody asked him.
  reginald: { paper: '#b3a5a6', ink: '#a0625c', other: '#d0c5c4', print: (cutter, x, y, tint) => {
    for (let k = 0; k < 8; k++) cutter.feather(x + Math.cos(k * 0.785) * 0.03, y + Math.sin(k * 0.785) * 0.03, 0.06, 0.02, k * 0.785, 0, tint, 0);
    cutter.round(x, y, 0.022, 0.022, tint, 0, 0);
  } },
  owl: { paper: '#8f8db5', ink: '#c9c6e0', other: '#6c6a98', print: (cutter, x, y, tint, i) => {
    const big = i % 3 ? 0.045 : 0.065;
    cutter.cut(Array.from({ length: 10 }, (_, k): Point => [x + Math.sin(k * 0.628) * big * (k % 2 ? 0.45 : 1), y + Math.cos(k * 0.628) * big * (k % 2 ? 0.45 : 1)]), tint, 0);
  } },
  // Ears of corn.
  scarecrow: { paper: '#a79ca6', ink: '#7f4f50', other: '#6f8676', print: (cutter, x, y, tint, i) => {
    cutter.line([[x, y - 0.08], [x, y + 0.05]], 0.007, tint);
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) cutter.feather(x, y - 0.045 + k * 0.035, 0.06, 0.024, Math.PI / 2 - side * (0.75 - (i % 2) * 0.1), 0, tint, 0);
  } },
};

/** The paper inside the lid. Somebody printed it with a cut potato, so no two prints came out alike. */
export function lining(name: MorningName): THREE.CanvasTexture {
  const size = 1024;
  const wide = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ink = canvas.getContext('2d')!;
  const rand = seeded(name.length * 31 + 7);
  const { paper, ink: first, other, print } = stamps[name];
  ink.fillStyle = paper;
  ink.fillRect(0, 0, size, size);
  ink.setTransform(size / wide, 0, 0, -size / wide, 0, size);
  const cutter = new Cutter(ink, name.length * 9 + 2);
  for (let row = 0; row < 10; row++) {
    for (let i = 0; i < 9; i++) {
      ink.globalAlpha = 0.6 + rand() * 0.35;
      print(cutter, ((i + (row % 2 ? 0.75 : 0.25)) / 9) * wide + (rand() - 0.5) * 0.02, ((row + 0.5) / 10) * wide + (rand() - 0.5) * 0.02, (i + row) % 3 ? first : other, i + row);
    }
  }
  ink.globalAlpha = 1;
  for (let i = 0; i < 4000; i++) {
    ink.fillStyle = rand() < 0.5 ? 'rgb(60 35 50 / 12%)' : 'rgb(255 240 235 / 14%)';
    ink.fillRect(rand() * wide, rand() * wide, 0.004 + rand() * 0.014, 0.003);
  }
  return finish(canvas);
}
