import * as THREE from 'three/webgpu';
import { seeded, type Random } from '../../core/random';
import { eggPath } from './egg';

/** What one sheet covers, in units, and how finely it is drawn. An opened egg is two units tall and stands around 0, 0. */
const SHEET = { wide: 1.8, high: 2.2, fine: 380 };
/** The inside of the egg, next to its outside. */
export const INSIDE = 0.92;

export type Point = [x: number, y: number];

/** Scissors, coloured paper and a glue stick. Measures are in units from the middle of the egg, y going up. */
export class Cutter {
  private readonly rand: Random;

  constructor(readonly ink: CanvasRenderingContext2D, seed: number) {
    this.rand = seeded(seed * 131 + 17);
  }

  /** One piece, a little off the line, with the shadow it throws on whatever it is glued to. */
  cut(points: readonly Point[], color: string, lift = 1): void {
    const { ink, rand } = this;
    this.shadow(lift);
    ink.fillStyle = color;
    ink.beginPath();
    for (const [x, y] of points) ink.lineTo(x + (rand() - 0.5) * 0.008, y + (rand() - 0.5) * 0.008);
    ink.closePath();
    ink.fill();
    this.shadow(0);
  }

  round(x: number, y: number, wide: number, high: number, color: string, turn = 0, lift = 1): void {
    this.cut(Array.from({ length: 22 }, (_, i): Point => {
      const angle = (i / 22) * Math.PI * 2;
      const [across, up] = [Math.cos(angle) * wide, Math.sin(angle) * high];
      return [x + across * Math.cos(turn) - up * Math.sin(turn), y + across * Math.sin(turn) + up * Math.cos(turn)];
    }), color, lift);
  }

  box(x: number, y: number, wide: number, high: number, color: string, turn = 0, lift = 1): void {
    const corners: Point[] = [[-wide / 2, -high / 2], [wide / 2, -high / 2], [wide / 2, high / 2], [-wide / 2, high / 2]];
    this.cut(corners.map(([a, b]): Point => [x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn)]), color, lift);
  }

  line(points: readonly Point[], thick: number, color: string): void {
    const { ink } = this;
    ink.strokeStyle = color;
    ink.lineWidth = thick;
    ink.lineCap = ink.lineJoin = 'round';
    ink.beginPath();
    for (const [x, y] of points) ink.lineTo(x, y);
    ink.stroke();
  }

  /** A sheet from edge to edge, torn along the top. `top` says how high it reaches. */
  land(top: (x: number) => number, color: string): void {
    const edge = Array.from({ length: 61 }, (_, i): Point => {
      const x = -0.9 + i * 0.03;
      return [x, top(x) + (this.rand() - 0.5) * 0.014];
    });
    this.cut([[-0.95, -1.2], ...edge, [0.95, -1.2]], color, 1.6);
  }

  /** Takes a piece out again. */
  hole(points: readonly Point[]): void {
    this.ink.globalCompositeOperation = 'destination-out';
    this.cut(points, '#000', 0);
    this.ink.globalCompositeOperation = 'source-over';
  }

  /** The sun is not in any of them. Where it was, somebody has cut it out, and it was the shape of an egg. */
  sun(x: number, y: number, tall = 0.44): void {
    this.hole(eggPath(tall, x, y).map((point): Point => [point.x, point.y]));
  }

  private shadow(lift: number): void {
    this.ink.shadowColor = lift ? 'rgb(40 20 45 / 55%)' : 'transparent';
    this.ink.shadowBlur = lift * 7;
    this.ink.shadowOffsetX = lift * 2;
    this.ink.shadowOffsetY = lift * 4;
  }
}

/** One sheet of paper in the egg. `clip` cuts it to the egg's own shape; whatever moves about is left whole. */
export function sheet(seed: number, clip: boolean, draw: (cutter: Cutter) => void): THREE.Mesh {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [SHEET.wide * SHEET.fine, SHEET.high * SHEET.fine];
  const ink = canvas.getContext('2d')!;
  ink.setTransform(SHEET.fine, 0, 0, -SHEET.fine, canvas.width / 2, canvas.height / 2);
  if (clip) {
    ink.beginPath();
    for (const { x, y } of eggPath(2 * (INSIDE + 0.03))) ink.lineTo(x, y);
    ink.clip();
  }
  draw(new Cutter(ink, seed));
  // Fibres, only where there is paper.
  const rand = seeded(seed * 71 + 3);
  ink.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 700; i++) {
    ink.fillStyle = rand() < 0.5 ? 'rgb(50 25 45 / 7%)' : 'rgb(255 240 235 / 9%)';
    const [x, y] = [(rand() - 0.5) * SHEET.wide, (rand() - 0.5) * SHEET.high];
    ink.fillRect(x, y, 0.02 + rand() * 0.07, 0.004);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(SHEET.wide, SHEET.high),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }),
  );
}
