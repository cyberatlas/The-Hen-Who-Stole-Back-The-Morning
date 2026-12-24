import { seeded, type Random } from '../puppet/craft';

/** A luggage tag with a punched hole, a torn sheet folded in three, a small slip, or a round torn by hand. */
export type PaperShape = 'tag' | 'sheet' | 'slip' | 'round';

type Point = [number, number];

/** How solid the paper is. The rest is the room showing through. */
const PAPER = 0.3;
/** Room around the paper for its shadow, in pixels. */
const MARGIN = 5;

/** Puts a piece of thin, see-through paper behind an element, and recuts it when the element changes size. */
export function paperBehind(element: HTMLElement, shape: PaperShape): void {
  const cut = () => {
    const { offsetWidth: width, offsetHeight: height } = element;
    if (width === 0 || height === 0) return;
    element.style.backgroundImage = `url(${drawPaper(width, height, shape)})`;
    element.style.backgroundSize = '100% 100%';
  };
  new ResizeObserver(cut).observe(element);
  cut();
}

function drawPaper(width: number, height: number, shape: PaperShape): string {
  const rand = seeded(shape.length * 131 + 7);
  const canvas = document.createElement('canvas');
  const sharpness = Math.min(3, Math.max(2, window.devicePixelRatio));
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
  const pen = canvas.getContext('2d')!;
  pen.scale(canvas.width / width, canvas.height / height);

  const outline = tornEdge(corners(width, height, shape), shape === 'sheet' || shape === 'round' ? 1.5 : 0.7, rand);

  // A shadow all round, with the paper's own area cut back out of it so it stays see-through.
  pen.save();
  pen.shadowColor = 'rgb(5 3 15 / 75%)';
  pen.shadowBlur = 4 * sharpness;
  pen.shadowOffsetY = 1.5 * sharpness;
  pen.fill(outline);
  pen.restore();
  pen.globalCompositeOperation = 'destination-out';
  pen.fill(outline);
  pen.globalCompositeOperation = 'source-over';

  pen.save();
  pen.clip(outline);
  pen.fillStyle = `rgb(232 196 172 / ${PAPER})`;
  pen.fillRect(0, 0, width, height);
  blotches(pen, width, height, rand);
  fibres(pen, width, height, rand);
  if (shape === 'sheet') creases(pen, width, height);
  // Torn paper is paler where its inside shows.
  pen.strokeStyle = 'rgb(255 244 236 / 16%)';
  pen.lineWidth = 7;
  pen.stroke(outline);
  pen.strokeStyle = 'rgb(255 240 226 / 50%)';
  pen.lineWidth = 1.6;
  pen.stroke(outline);
  pen.restore();

  if (shape === 'tag') hole(pen, 19, height / 2);
  return canvas.toDataURL();
}

function corners(width: number, height: number, shape: PaperShape): Point[] {
  const [left, top, right, bottom] = [MARGIN, MARGIN - 1, width - MARGIN, height - MARGIN];
  if (shape === 'tag') {
    const slant = 11;
    return [[left + slant, top], [right, top + 1], [right - 2, height / 2], [right, bottom - 1], [left + slant, bottom], [left, bottom - slant], [left, top + slant]];
  }
  if (shape === 'round') {
    return Array.from({ length: 22 }, (_, i) => {
      const angle = (i / 22) * Math.PI * 2;
      return [width / 2 + (Math.cos(angle) * (right - left)) / 2, height / 2 + (Math.sin(angle) * (bottom - top)) / 2];
    });
  }
  const skew = shape === 'sheet' ? 2 : 1;
  return [[left, top + skew], [right - skew, top], [right, bottom - skew], [left + skew, bottom]];
}

/** Follows the corners with small wobbles, as if torn along a ruler. */
function tornEdge(points: Point[], roughness: number, rand: Random): Path2D {
  const path = new Path2D();
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    const length = Math.hypot(nextX - x, nextY - y);
    const steps = Math.max(1, Math.round(length / 4));
    let drift = 0;
    for (let step = 0; step < steps; step++) {
      const along = step / steps;
      drift = drift * 0.7 + (rand() - 0.5) * roughness;
      const px = x + (nextX - x) * along - ((nextY - y) / length) * drift;
      const py = y + (nextY - y) * along + ((nextX - x) / length) * drift;
      if (i === 0 && step === 0) path.moveTo(px, py);
      else path.lineTo(px, py);
    }
  });
  path.closePath();
  return path;
}

/** Thicker and thinner patches, as in handmade paper held up to a light. */
function blotches(pen: CanvasRenderingContext2D, width: number, height: number, rand: Random): void {
  for (let i = 0; i < (width * height) / 900; i++) {
    const [x, y, size] = [rand() * width, rand() * height, 12 + rand() * 26];
    const tone = rand() < 0.5 ? '255 240 230' : '50 32 48';
    const patch = pen.createRadialGradient(x, y, 0, x, y, size);
    patch.addColorStop(0, `rgb(${tone} / 9%)`);
    patch.addColorStop(1, `rgb(${tone} / 0%)`);
    pen.fillStyle = patch;
    pen.fillRect(x - size, y - size, size * 2, size * 2);
  }
}

function fibres(pen: CanvasRenderingContext2D, width: number, height: number, rand: Random): void {
  pen.lineCap = 'round';
  for (let i = 0; i < (width * height) / 11; i++) {
    const [x, y, angle, length] = [rand() * width, rand() * height, rand() * Math.PI * 2, 1 + rand() ** 3 * 9];
    const bend = angle + (rand() - 0.5) * 0.9;
    pen.strokeStyle = rand() < 0.62 ? `rgb(255 238 222 / ${0.05 + rand() * 0.13})` : `rgb(48 28 34 / ${0.05 + rand() * 0.15})`;
    pen.lineWidth = 0.4 + rand() * 0.8;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5, y + Math.sin(angle) * length * 0.5,
      x + Math.cos(bend) * length, y + Math.sin(bend) * length,
    );
    pen.stroke();
  }
}

/** Two folds. The middle panel leans away from the light, so it is a little darker. */
function creases(pen: CanvasRenderingContext2D, width: number, height: number): void {
  const folds = [height * 0.36, height * 0.68];
  const shade = pen.createLinearGradient(0, folds[0], 0, folds[1]);
  shade.addColorStop(0, 'rgb(30 18 35 / 20%)');
  shade.addColorStop(1, 'rgb(30 18 35 / 4%)');
  pen.fillStyle = shade;
  pen.fillRect(0, folds[0], width, folds[1] - folds[0]);
  for (const y of folds) {
    pen.fillStyle = 'rgb(255 240 226 / 17%)';
    pen.fillRect(0, y - 1, width, 1);
    pen.fillStyle = 'rgb(30 18 35 / 20%)';
    pen.fillRect(0, y, width, 1);
  }
}

/** A punched hole with a paper ring stuck round it. */
function hole(pen: CanvasRenderingContext2D, x: number, y: number): void {
  const ring = (radius: number) => {
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
  };
  ring(7.5);
  pen.fillStyle = 'rgb(255 240 230 / 42%)';
  pen.fill();
  ring(4);
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = '#000';
  pen.fill();
  pen.globalCompositeOperation = 'source-over';
  pen.strokeStyle = 'rgb(20 12 25 / 55%)';
  pen.lineWidth = 1;
  pen.stroke();
}
