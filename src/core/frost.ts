import { seeded } from './random';

/** How far each sheet of frost grows in from the edges, as a share of the shorter side, and when it shows. */
const SHEETS = [
  { reach: 0.1, from: 0, to: 0.4 },
  { reach: 0.19, from: 0.25, to: 0.7 },
  { reach: 0.31, from: 0.55, to: 1 },
];
const STEPS = 10;

/** Ferns of frost on the inside of the screen, as on a window. They creep in while Maude gets colder. */
export class Frost {
  private readonly sheets = SHEETS.map(() => document.createElement('canvas'));
  private shown = -1;

  constructor(parent: HTMLElement) {
    for (const sheet of this.sheets) {
      sheet.className = 'frost';
      parent.append(sheet);
    }
    const cut = () => this.sheets.forEach((sheet, i) => drawFerns(sheet, parent.offsetWidth, parent.offsetHeight, SHEETS[i].reach, 31 + i * 17));
    new ResizeObserver(cut).observe(parent);
    cut();
  }

  /** `chill` from 0, none, to 1. It grows in small steps, like everything made by hand here. */
  update(chill: number): void {
    const step = Math.round(chill * STEPS);
    if (step === this.shown) return;
    this.shown = step;
    this.sheets.forEach((sheet, i) => {
      const { from, to } = SHEETS[i];
      const amount = Math.min(1, Math.max(0, (step / STEPS - from) / (to - from)));
      sheet.style.opacity = String(amount * 0.9);
      sheet.hidden = amount === 0;
    });
  }
}

function drawFerns(canvas: HTMLCanvasElement, width: number, height: number, share: number, seed: number): void {
  if (width === 0 || height === 0) return;
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d')!;
  const rand = seeded(seed);
  rand();
  const reach = Math.min(width, height) * share;
  const round = (width + height) * 2;
  /** A spot on the edge, and which way is in. */
  const edge = (along: number): [number, number, number] => {
    if (along < width) return [along, 0, Math.PI / 2];
    if (along < width + height) return [width, along - width, Math.PI];
    if (along < width * 2 + height) return [along - width - height, height, -Math.PI / 2];
    return [0, along - width * 2 - height, 0];
  };
  pen.lineCap = 'round';
  const fern = (x: number, y: number, way: number, long: number, thick: number, depth: number): void => {
    const steps = 7;
    let [px, py, angle] = [x, y, way];
    const bend = (rand() - 0.5) * 0.16;
    for (let i = 0; i < steps; i++) {
      const [nx, ny] = [px + (Math.cos(angle) * long) / steps, py + (Math.sin(angle) * long) / steps];
      const left = 1 - i / steps;
      pen.strokeStyle = `rgb(222 230 255 / ${0.2 + 0.4 * left})`;
      pen.lineWidth = Math.max(0.6, thick * left);
      pen.beginPath();
      pen.moveTo(px, py);
      pen.lineTo(nx, ny);
      pen.stroke();
      if (depth > 0 && i > 0) for (const side of [-1, 1]) fern(nx, ny, angle + side * (0.85 + rand() * 0.25), long * 0.36 * left + 2, thick * 0.6, depth - 1);
      [px, py] = [nx, ny];
      angle += bend;
    }
  };
  for (let along = 0; along < round; along += reach * (0.3 + rand() * 0.35)) {
    const [x, y, way] = edge(along);
    // Frost is thickest in the corners.
    const corner = Math.min(Math.hypot(x, y), Math.hypot(width - x, y), Math.hypot(x, height - y), Math.hypot(width - x, height - y));
    const long = reach * (0.45 + rand() * 0.4 + 0.6 * Math.max(0, 1 - corner / (reach * 3)));
    fern(x, y, way + (rand() - 0.5) * 0.9, long, 2.4, 2);
  }
  // Breath on the glass behind the ferns.
  for (const [x0, y0, x1, y1] of [[0, 0, 0, reach], [0, height, 0, height - reach], [0, 0, reach, 0], [width, 0, width - reach, 0]]) {
    const haze = pen.createLinearGradient(x0, y0, x1, y1);
    haze.addColorStop(0, 'rgb(196 208 250 / 34%)');
    haze.addColorStop(1, 'rgb(196 208 250 / 0%)');
    pen.fillStyle = haze;
    pen.fillRect(0, 0, width, height);
  }
}
