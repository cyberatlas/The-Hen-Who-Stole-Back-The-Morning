import * as THREE from 'three/webgpu';
import { felt, foldedCard, paper, pin, seeded, solid, wire, type Form, type Random } from './craft';
import type { GooseDesign } from './gooseDesigns';
import { disc, fan, LEFT, plate, RIGHT, tint, type Quill } from './plumage';

/** What a goose on duty wears, and the forms he is so fond of. All of it from the kitchen drawer. */

/** Grey lines on pale paper: nobody can read them, and he prefers it that way. */
function print(kind: 'form' | 'news'): THREE.DataTexture {
  const [wide, high] = [96, 128];
  const rand = seeded(kind === 'form' ? 71 : 83);
  const data = new Uint8Array(wide * high * 4).fill(255);
  const block = (x: number, y: number, w: number, h: number, shade: number) => {
    for (let row = Math.max(0, y); row < Math.min(high, y + h); row++) for (let i = Math.max(0, x); i < Math.min(wide, x + w); i++) data.fill(shade, (row * wide + i) * 4, (row * wide + i) * 4 + 3);
  };
  for (let i = 0; i < wide * high; i++) data.fill(236 + Math.floor(rand() * 19), i * 4, i * 4 + 3);
  // Row 0 is the bottom of the page.
  if (kind === 'form') {
    block(14, 108, 68, 8, 70);
    for (let line = 0; line < 6; line++) {
      const y = 92 - line * 13;
      block(12, y, 8, 7, 90);
      block(14, y + 2, 4, 3, 240);
      block(26, y + 2, 26 + Math.floor(rand() * 34), 3, 130);
    }
    block(44, 12, 40, 2, 70);
  } else {
    block(8, 110, 80, 11, 60);
    for (const column of [8, 38, 68]) for (let y = 4; y < 100; y += 6) if (rand() < 0.9) block(column, y, 14 + Math.floor(rand() * 10), 3, 140);
    block(38, 56, 52, 38, 165);
  }
  const texture = new THREE.DataTexture(data, wide, high);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
const formPrint = print('form');
const newsPrint = print('news');

function printed(texture: THREE.Texture, color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: texture, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
}

/** A form, upright, facing +z, `tall` high. Creased across, because it has been through a lot of hands. */
export function form(tall: number): THREE.Group {
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(tall * 0.75, tall, 1, 2);
  const at = geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) if (Math.abs(at.getY(i)) < 0.01) at.setZ(i, -tall * 0.045);
  geometry.computeVertexNormals();
  group.add(solid(geometry, printed(formPrint, 0xe6e0ea)));
  return group;
}

/** The same form, approved: one webbed foot, in red. */
export function stampedForm(tall: number): THREE.Group {
  const group = form(tall);
  const mark = plate([[0, -0.03], [0.09, 0.12], [0.04, 0.11], [0, 0.16], [-0.04, 0.11], [-0.09, 0.12]], 0.006, paper(0xa82f38));
  mark.scale.setScalar(tall * 2);
  mark.position.set(0, -tall * 0.08, 0.004);
  mark.rotation.z = 0.2;
  group.add(mark);
  return group;
}

export interface Dressed {
  trunk: THREE.Object3D;
  /** The lowest piece of his neck. */
  neck: THREE.Object3D;
  head: THREE.Object3D;
  form: Form;
}

export function addUniform(design: GooseDesign, dressed: Dressed, rand: Random): void {
  if (design.uniform === 'hat') {
    dressed.head.add(newspaperHat(design));
    medals(design, dressed, 3);
  } else if (design.uniform === 'moustache') {
    dressed.head.add(moustache(design, rand));
    dressed.neck.add(scarf(design, rand));
    medals(design, dressed, 2);
  } else {
    dressed.head.add(spectacles(design), pencil(design));
    satchel(design, dressed);
  }
}

/** Folded from the Sunday paper, and worn sideways on, like an emperor's. */
function newspaperHat({ head: { high, deep }, colors }: GooseDesign): THREE.Group {
  const hat = new THREE.Group();
  const news = printed(newsPrint, colors.cloth);
  const sheet = (points: [number, number, number][], uvs: [number, number][]) => {
    const geometry = new THREE.BufferGeometry();
    const order = points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3];
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => points[i]), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => uvs[i]), 2));
    geometry.computeVertexNormals();
    return solid(geometry, news);
  };
  const [half, tall, open, brim] = [0.33, 0.33, 0.15, 0.095];
  for (const face of [1, -1]) {
    hat.add(sheet([[-half, 0, 0], [0, 0, open * face], [0, tall, 0]], [[0, 0], [0.5, 0], [0.5, 0.75]]));
    hat.add(sheet([[0, 0, open * face], [half, 0, 0], [0, tall, 0]], [[0.5, 0], [1, 0], [0.5, 0.75]]));
    // The brim is turned up, and stands off a little at the fold.
    const out = open * face * 1.16;
    hat.add(sheet([[-half * 1.04, -0.015, 0], [0, -0.015, out], [0, brim, out * 1.02], [-half * 0.86, brim, 0.012 * face]], [[0, 0.8], [0.5, 0.8], [0.5, 1], [0.06, 1]]));
    hat.add(sheet([[0, -0.015, out], [half * 1.04, -0.015, 0], [half * 0.86, brim, 0.012 * face], [0, brim, out * 1.02]], [[0.5, 0.8], [1, 0.8], [0.94, 1], [0.5, 1]]));
  }
  // A button for a cockade.
  const button = disc(0.045, 0.016, paper(colors.trim));
  button.position.set(0.1, 0.075, open * 0.86);
  button.rotation.y = 0.45;
  hat.add(button);
  hat.position.set(0, high * 1.24, deep * 0.12);
  hat.rotation.set(-0.12, 0, 0.1);
  return hat;
}

/** The bristles of an old brush, drooping on both sides of his bill. */
function moustache({ head: { high, deep }, bill, colors }: GooseDesign, rand: Random): THREE.Group {
  const group = new THREE.Group();
  const grey = tint(0x6c6277, colors.backDark, 0.1, rand).getHex();
  for (const side of [RIGHT, LEFT] as const) {
    const quills = Array.from({ length: 11 }, (_, i): Quill => ({
      at: new THREE.Vector3(side * (i % 6) * 0.009, -Math.floor(i / 6) * 0.018, i * 0.005), length: 0.25 - (i % 6) * 0.02, width: 0.05,
      open: 0.72 + (i % 6) * 0.15, shut: 0, color: tint(grey, 0x4a4359, rand() * 0.5, rand),
    }));
    const half = new THREE.Group();
    half.add(fan(quills, side, false).mesh);
    half.position.set(side * bill.wide * 0.62, high * 0.55 + bill.high * 0.1, deep * 1.16 + bill.long * 0.3);
    half.rotation.y = 0.45 * side;
    group.add(half);
  }
  return group;
}

/** Red yarn, twice round, with both ends down his front. Somebody knitted it for him, once. */
function scarf({ colors, neck: { low } }: GooseDesign, rand: Random): THREE.Group {
  const group = new THREE.Group();
  const wool = felt(colors.cloth);
  const stripe = felt(colors.eye);
  [[0.05, 1.12, 0.1], [0.135, 1.05, -0.12]].forEach(([y, wide, tip]) => {
    const loop = solid(new THREE.TorusGeometry(low * wide, 0.052, 10, 32).rotateX(Math.PI / 2), wool);
    loop.scale.y = 1.15;
    loop.position.y = y;
    loop.rotation.set(0.12, 0, tip);
    group.add(loop);
  });
  for (const [x, long, turn] of [[-0.06, 0.36, -0.12], [0.075, 0.27, 0.14]]) {
    const end = new THREE.Group();
    end.add(solid(new THREE.BoxGeometry(0.1, long, 0.028).translate(0, -long / 2, 0), wool));
    for (const up of [0.05, 0.1]) end.add(solid(new THREE.BoxGeometry(0.103, 0.02, 0.031).translate(0, up - long, 0), stripe));
    for (let i = 0; i < 5; i++) {
      const at = -0.04 + i * 0.02;
      end.add(wire(new THREE.Vector3(at, -long, 0), new THREE.Vector3(at + (rand() - 0.5) * 0.015, -long - 0.045, 0), 0.008, wool));
    }
    end.position.set(x, 0.08, low * 1.12 + 0.04);
    end.rotation.set(-0.42, x * 2, turn);
    group.add(end);
  }
  return group;
}

/** A strip of felt round him, over his feathers. `along` says how far forward it runs at each angle. */
function band(form: Form, color: number, wide: number, proud: number, along: (around: number) => number): THREE.Mesh {
  const steps = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const around = (i / steps) * Math.PI * 2;
    // Two edges tucked in, and two raised.
    [[-0.5, proud - 0.045], [-0.42, proud], [0.42, proud], [0.5, proud - 0.045]].forEach(([across, out], j) => {
      const { position, normal } = form.surface(along(around) + across * wide, around);
      position.addScaledVector(normal, out);
      positions.push(position.x, position.y, position.z);
      uvs.push(i / 8, j / 6);
      if (i === steps || j === 3) return;
      const a = i * 4 + j;
      indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = felt(color);
  material.side = THREE.DoubleSide;
  return solid(geometry, material);
}

/** Bottle caps on scraps of ribbon, for services to paperwork. */
function medals({ colors, uniform }: GooseDesign, { trunk, form }: Dressed, count: number): void {
  const ribbons = [colors.trim, 0x5f7f9c, 0x7c6a90];
  for (let i = 0; i < count; i++) {
    const { position, normal } = form.surface(0.95, Math.PI + (uniform === 'moustache' ? 0.5 : 0.05) + i * 0.4);
    const medal = new THREE.Group();
    const ribbon = solid(new THREE.BoxGeometry(0.062, 0.1, 0.012), felt(ribbons[(i + (uniform === 'moustache' ? 1 : 0)) % 3]));
    const points = Array.from({ length: 42 }, (_, n): [number, number] => {
      const angle = (n / 42) * Math.PI * 2;
      const radius = n % 2 ? 0.052 : 0.044;
      return [Math.sin(angle) * radius, Math.cos(angle) * radius];
    });
    const cap = plate(points, 0.024, paper(i === 1 ? colors.trim : 0x9a95a8));
    cap.position.set(0, -0.085, 0.006);
    const dot = disc(0.026, 0.006, paper(i === 1 ? colors.eye : 0xc4bfd0));
    dot.position.set(0, -0.085, 0.022);
    medal.add(ribbon, cap, dot);
    medal.position.copy(position).addScaledVector(normal, 0.085);
    medal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().setY(Math.max(normal.y, -0.1)).normalize());
    medal.rotateZ((i - 1) * 0.08);
    trunk.add(medal);
  }
}

/** Bent from one piece of wire, far down his bill, so that he can look over them. */
function spectacles({ head: { high, deep }, bill }: GooseDesign): THREE.Group {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x8d8898, roughness: 0.5, metalness: 0.3 });
  for (const side of [RIGHT, LEFT]) {
    const rim = solid(new THREE.TorusGeometry(0.072, 0.009, 6, 24), metal);
    rim.position.set(side * 0.092, 0, 0);
    rim.rotation.y = 0.3 * side;
    group.add(rim, wire(new THREE.Vector3(side * 0.16, 0.01, -0.02), new THREE.Vector3(side * 0.15, 0.05, -0.26), 0.007, metal));
  }
  group.add(wire(new THREE.Vector3(-0.026, 0.012, 0.012), new THREE.Vector3(0.026, 0.012, 0.012), 0.009, metal));
  group.position.set(0, high * 0.55 + bill.high * 0.5, deep * 1.3 + bill.long * 0.3);
  group.rotation.x = -0.12;
  return group;
}

/** Behind the ear he hasn't got. */
function pencil({ head: { wide, high }, colors }: GooseDesign): THREE.Group {
  const group = new THREE.Group();
  const shaft = solid(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), foldedCard(colors.trim));
  const wood = solid(new THREE.ConeGeometry(0.018, 0.045, 6), foldedCard(0xcdb8a4));
  wood.position.y = 0.172;
  const rubber = solid(new THREE.CylinderGeometry(0.019, 0.019, 0.03, 10), felt(0xb06a70));
  rubber.position.y = -0.162;
  group.add(shaft, wood, rubber);
  group.rotation.set(1.25, 0, -0.12);
  group.position.set(-wide * 0.98, high * 1.02, -0.03);
  return group;
}

/** Full of forms. The strap goes over his back, and the bag hangs where a wing doesn't cover it. */
function satchel({ colors }: GooseDesign, { trunk, form: shape }: Dressed): void {
  trunk.add(band(shape, colors.cloth, 0.04, 0.05, (around) => 0.8 - Math.cos(around) * 0.11));
  const bag = new THREE.Group();
  const leather = felt(colors.cloth);
  const pouch = solid(new THREE.BoxGeometry(0.3, 0.24, 0.1), leather);
  const flap = plate([[-0.155, 0.13], [0.155, 0.13], [0.15, -0.01], [0, -0.05], [-0.15, -0.01]], 0.02, paper(colors.cloth));
  flap.position.z = 0.062;
  const button = pin(0.022);
  button.rotation.y = -Math.PI / 2;
  button.position.set(0, -0.01, 0.08);
  bag.add(pouch, flap, button);
  for (let i = 0; i < 4; i++) {
    const sheet = form(0.24);
    sheet.position.set(-0.05 + i * 0.035, 0.1 + (i % 2) * 0.03, -0.03 + i * 0.018);
    sheet.rotation.z = (i - 1.5) * 0.13;
    bag.add(sheet);
  }
  // Under his chin like a postman's, where the player can't miss it.
  const { position, normal } = shape.surface(0.86, Math.PI);
  bag.position.copy(position).addScaledVector(normal, 0.13);
  bag.rotation.x = -0.05;
  trunk.add(bag);
}
