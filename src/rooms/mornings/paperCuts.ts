import * as THREE from 'three/webgpu';
import { cameraPosition, float, mix, positionWorld, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { seeded, type Random } from '../../core/random';
import { eggPath, TAPER, WIDE } from './egg';

/** How many dots there are to a unit. An opened egg is two units tall and stands around 0, 0. */
const FINE = 520;
/** What a sheet covers that fills the egg, in units: left, bottom, right, top. */
const WHOLE: Patch = [-0.95, -1.12, 0.95, 1.12];
/** The inside of the egg, next to its outside. */
export const INSIDE = 0.92;

export type Point = [x: number, y: number];
export type Patch = readonly [left: number, bottom: number, right: number, top: number];

/** A smooth way through these points. */
function bend(path: Path2D, points: readonly Point[], closed: boolean): void {
  const many = points.length;
  const at = (i: number) => (closed ? points[(i + many) % many] : points[Math.min(many - 1, Math.max(0, i))]);
  path.moveTo(...at(0));
  for (let i = 0; i < (closed ? many : many - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) path.closePath();
}

/** Scissors, coloured paper and a glue stick. Measures are in units from the middle of the egg, y going up. */
export class Cutter {
  private readonly rand: Random;

  constructor(readonly ink: CanvasRenderingContext2D, seed: number) {
    this.rand = seeded(seed * 131 + 17);
  }

  /** One piece with straight sides, a little off the line, with the shadow it throws on whatever it is glued to. */
  cut(points: readonly Point[], color: string, lift = 1): void {
    const path = new Path2D();
    for (const [x, y] of this.slip(points)) path.lineTo(x, y);
    path.closePath();
    this.glue(path, color, lift);
  }

  /** One piece cut in a single curve through these points. */
  curved(points: readonly Point[], color: string, lift = 1): void {
    const path = new Path2D();
    bend(path, this.slip(points), true);
    this.glue(path, color, lift);
  }

  round(x: number, y: number, wide: number, high: number, color: string, turn = 0, lift = 1): void {
    this.curved(Array.from({ length: 12 }, (_, i): Point => {
      const angle = (i / 12) * Math.PI * 2;
      const [across, up] = [Math.cos(angle) * wide, Math.sin(angle) * high];
      return [x + across * Math.cos(turn) - up * Math.sin(turn), y + across * Math.sin(turn) + up * Math.cos(turn)];
    }), color, lift);
  }

  box(x: number, y: number, wide: number, high: number, color: string, turn = 0, lift = 1): void {
    const corners: Point[] = [[-wide / 2, -high / 2], [wide / 2, -high / 2], [wide / 2, high / 2], [-wide / 2, high / 2]];
    this.cut(corners.map(([a, b]): Point => [x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn)]), color, lift);
  }

  /** A feather or a leaf: it leaves x, y in the direction `turn`, and curls by `curl` on the way. */
  feather(x: number, y: number, long: number, wide: number, turn: number, curl: number, color: string, lift = 0.5): void {
    const [left, right]: Point[][] = [[], []];
    let [px, py] = [x, y];
    for (let i = 0; i <= 6; i++) {
      const angle = turn + (curl * i) / 6;
      const half = (wide / 2) * Math.sin(Math.PI * (0.12 + (i / 6) * 0.84)) ** 0.8;
      left.push([px - Math.sin(angle) * half, py + Math.cos(angle) * half]);
      right.unshift([px + Math.sin(angle) * half, py - Math.cos(angle) * half]);
      px += (Math.cos(angle) * long) / 6;
      py += (Math.sin(angle) * long) / 6;
    }
    this.curved([...left, ...right], color, lift);
  }

  /** A strip, or with no `lift` a line drawn in pencil. It bends through its points. */
  line(points: readonly Point[], thick: number, color: string, lift = 0): void {
    const { ink } = this;
    const path = new Path2D();
    bend(path, points, false);
    this.shadow(lift);
    ink.strokeStyle = color;
    ink.lineWidth = thick;
    ink.lineCap = ink.lineJoin = 'round';
    ink.stroke(path);
    this.shadow(0);
  }

  /** A sheet from edge to edge, torn along the top. `top` says how high it reaches. */
  land(top: (x: number) => number, color: string): void {
    const edge = Array.from({ length: 101 }, (_, i): Point => {
      const x = -1 + i * 0.02;
      return [x, top(x) + (this.rand() - 0.5) * 0.011];
    });
    // Torn paper shows its white core along the tear.
    const body = (down: number): Point[] => [[-1.05, -1.3], ...edge.map(([x, y]): Point => [x, y - down * (0.6 + this.rand() * 0.8)]), [1.05, -1.3]];
    const path = new Path2D();
    for (const [x, y] of body(0)) path.lineTo(x, y);
    this.shadow(1.6);
    this.ink.fillStyle = color;
    this.ink.fill(path);
    this.shadow(0);
    this.ink.fillStyle = 'rgb(255 240 236 / 42%)';
    this.ink.fill(path);
    const inner = new Path2D();
    for (const [x, y] of body(0.011)) inner.lineTo(x, y);
    this.ink.fillStyle = color;
    this.ink.fill(inner);
  }

  /** Light on paper: it starts at x, y and is gone at `far`. */
  shine(x: number, y: number, far: number, color: string): void {
    const { ink } = this;
    const fade = ink.createRadialGradient(x, y, 0, x, y, far);
    fade.addColorStop(0, `rgb(${color} / 60%)`);
    fade.addColorStop(0.5, `rgb(${color} / 20%)`);
    fade.addColorStop(1, `rgb(${color} / 0%)`);
    ink.globalCompositeOperation = 'source-atop';
    ink.fillStyle = fade;
    ink.fillRect(-2, -2, 4, 4);
    ink.globalCompositeOperation = 'source-over';
  }

  /** Takes a piece out again. */
  hole(points: readonly Point[]): void {
    this.ink.globalCompositeOperation = 'destination-out';
    this.cut(points, '#000', 0);
    this.ink.globalCompositeOperation = 'source-over';
  }

  /** The sun is not in any of them. Where it was, somebody has cut it out, and it was the shape of an egg. */
  sun(x: number, y: number, tall = 0.44): void {
    const edge = eggPath(tall, x, y).map((point): Point => [point.x, point.y]);
    this.hole(edge);
  }

  /** Nobody cuts quite along the line, and small pieces are cut with more care. */
  private slip(points: readonly Point[]): Point[] {
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const off = Math.min(0.008, size * 0.045);
    return points.map(([x, y]) => [x + (this.rand() - 0.5) * off, y + (this.rand() - 0.5) * off]);
  }

  private glue(path: Path2D, color: string, lift: number): void {
    const { ink } = this;
    this.shadow(lift);
    ink.fillStyle = color;
    ink.fill(path);
    this.shadow(0);
    if (!lift) return;
    // The thickness of the paper: it catches the light along the top, and not along the bottom.
    ink.save();
    ink.clip(path);
    for (const [way, tint] of [[1, 'rgb(255 242 236 / 38%)'], [-1, 'rgb(35 18 45 / 24%)']] as const) {
      ink.save();
      ink.translate(way * 0.002, way * -0.004);
      ink.strokeStyle = tint;
      ink.lineWidth = 0.007;
      ink.stroke(path);
      ink.restore();
    }
    ink.restore();
  }

  private shadow(lift: number): void {
    this.ink.shadowColor = lift ? 'rgb(40 20 45 / 50%)' : 'transparent';
    this.ink.shadowBlur = lift * FINE * 0.022;
    this.ink.shadowOffsetX = lift * FINE * 0.006;
    this.ink.shadowOffsetY = lift * FINE * 0.012;
  }
}

/** The light in an egg: how far the morning has come up, from 0 to 1, and where the hole is that it comes in by. */
export class Daylight {
  readonly up = uniform(0);
  readonly from = uniform(new THREE.Vector2());

  /**
   * What the light makes of a colour that stands `deep` inside, and how much of it shows through the opening.
   * It is cut off along the egg's edge as the camera sees it, so a sheet never has to fit.
   */
  private seen(deep: number) {
    const ray = positionWorld.sub(cameraPosition);
    const at = cameraPosition.xy.add(ray.xy.mul(cameraPosition.z.negate().div(ray.z)));
    // A little under the rim, which hides the edge.
    const size = INSIDE + 0.03;
    const high = at.y.div(size);
    const across = at.x.div(float(1).sub(high.mul(TAPER)).mul(WIDE * 2 * size));
    const inside = float(1).sub(high.mul(high)).sub(across.mul(across));
    // The rim shades what lies deep, most of all under the top.
    const shade = smoothstep(0.02, 0.16 + deep * 0.7, inside.sub(high.max(0).mul(deep * 0.25))).mul(0.55).add(0.45);
    const away = vec2(at).sub(this.from).length();
    return { opacity: smoothstep(0, 0.012, inside), shade, near: away.mul(away).mul(-5).exp() };
  }

  /** The bright paper at the very back. */
  behind(): THREE.Material {
    const material = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true });
    const { opacity, near } = this.seen(0);
    material.colorNode = mix(vec3(0.3, 0.2, 0.36), vec3(1.5, 0.86, 0.62).mul(near.mul(0.35).add(0.8)), this.up);
    material.opacityNode = opacity;
    return material;
  }

  on(map: THREE.Texture, deep: number, lit: number): THREE.Material {
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const paper = texture(map);
    const { opacity, shade, near } = this.seen(deep);
    const morning = paper.rgb.mul(vec3(1.06, 0.97, 0.92)).mul(float(1).add(near.mul(0.25 * lit))).add(vec3(0.3, 0.1, 0.045).mul(near.mul(lit).add(deep * 0.25 * lit)));
    material.colorNode = mix(paper.rgb.mul(vec3(0.24, 0.23, 0.44)), morning, this.up).mul(shade);
    material.opacityNode = paper.a.mul(opacity);
    return material;
  }
}

/** One sheet of paper in the egg. `patch` is what it covers, for a small piece that moves about. */
export function sheet(seed: number, light: Daylight, { deep, lit = 1, patch = WHOLE }: { deep: number; lit?: number; patch?: Patch }, draw: (cutter: Cutter) => void): THREE.Mesh {
  const [left, bottom, right, top] = patch;
  const [wide, high] = [right - left, top - bottom];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(wide * FINE), Math.round(high * FINE)];
  const ink = canvas.getContext('2d')!;
  ink.setTransform(FINE, 0, 0, -FINE, -left * FINE, top * FINE);
  draw(new Cutter(ink, seed));
  // Mottled, with short fibres lying every way, and only where there is paper.
  const rand = seeded(seed * 71 + 3);
  ink.globalCompositeOperation = 'source-atop';
  const area = wide * high;
  for (let i = 0; i < area * 90; i++) {
    const [x, y, size] = [left + rand() * wide, bottom + rand() * high, 0.05 + rand() * 0.12];
    const tint = rand() < 0.5 ? '45 22 50' : '255 240 235';
    const blot = ink.createRadialGradient(x, y, 0, x, y, size);
    blot.addColorStop(0, `rgb(${tint} / 7%)`);
    blot.addColorStop(1, `rgb(${tint} / 0%)`);
    ink.fillStyle = blot;
    ink.fillRect(x - size, y - size, size * 2, size * 2);
  }
  ink.lineWidth = 0.0022;
  for (let i = 0; i < area * 700; i++) {
    ink.strokeStyle = rand() < 0.5 ? 'rgb(50 25 45 / 11%)' : 'rgb(255 240 235 / 10%)';
    const [x, y, angle, long] = [left + rand() * wide, bottom + rand() * high, rand() * Math.PI, 0.01 + rand() * 0.03];
    ink.beginPath();
    ink.moveTo(x, y);
    ink.quadraticCurveTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long, x + Math.cos(angle + 0.5) * long * 1.6, y + Math.sin(angle + 0.5) * long * 1.6);
    ink.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const piece = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).translate((left + right) / 2, (bottom + top) / 2, 0), light.on(map, deep, lit));
  piece.userData.map = map;
  return piece;
}
