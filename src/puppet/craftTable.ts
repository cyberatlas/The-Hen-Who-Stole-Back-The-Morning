import * as THREE from 'three/webgpu';
import { palette } from '../light/palette';
import { paper, seeded, solid } from './craft';

/** What the pages for choosing a look share: the table, the name cards, and turning things round by hand. */

/** A folded card with a name and a line under it. */
export function nameCard(title: string, motto: string): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 320;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#e2d8d0';
  pen.fillRect(0, 0, 768, 320);
  pen.fillStyle = '#2b2030';
  pen.textAlign = 'center';
  pen.font = 'bold 104px Georgia, serif';
  pen.fillText(title, 384, 150, 720);
  pen.font = 'italic 62px Georgia, serif';
  pen.fillText(motto, 384, 248, 720);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const group = new THREE.Group();
  const front = solid(new THREE.BoxGeometry(1.3, 0.54, 0.014), paper(0xffffff));
  (front.material as THREE.MeshStandardMaterial).map = texture;
  front.rotation.x = -0.5;
  front.position.y = 0.24;
  const back = solid(new THREE.BoxGeometry(1.3, 0.54, 0.014), paper(0xcfc4bc));
  back.rotation.x = 0.5;
  back.position.set(0, 0.24, -0.26);
  group.add(front, back);
  return group;
}

export function craftTable(): THREE.Group {
  const rand = seeded(5);
  const group = new THREE.Group();
  for (let i = 0; i < 42; i++) {
    const color = new THREE.Color(palette.cardboard).offsetHSL((rand() - 0.5) * 0.02, -0.08, (rand() - 0.5) * 0.06);
    const plank = solid(new THREE.BoxGeometry(60, 0.1, 0.68), paper(color.getHex()));
    plank.position.set((rand() - 0.5) * 3, -0.05 - rand() * 0.012, 14 - i * 0.7);
    group.add(plank);
  }
  return group;
}

/** The lamp over the table. */
export function tableLamp(intensity: number): THREE.PointLight {
  const lamp = new THREE.PointLight(palette.amber, intensity, 16, 1.5);
  lamp.position.set(-1.1, 4.2, 3.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 0.5;
  lamp.shadow.bias = -0.001;
  lamp.shadow.normalBias = 0.012;
  lamp.shadow.radius = 3;
  return lamp;
}

/** Drag to turn everything on the table together; tap one to come closer, tap again to go back. */
export class Turntable {
  /** Which one is looked at up close, or null for all of them. */
  closeUp: number | null = null;

  constructor(canvas: HTMLCanvasElement, camera: THREE.Camera, { count, spacing }: { count: number; spacing: number }, public turn: number, changed: () => void) {
    let drag: { x: number; turn: number; moved: boolean } | null = null;
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, turn: this.turn, moved: false };
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const distance = event.clientX - drag.x;
      if (Math.abs(distance) > 8) drag.moved = true;
      if (drag.moved) this.turn = drag.turn + distance * 0.008;
    });
    canvas.addEventListener('pointercancel', () => (drag = null));
    canvas.addEventListener('pointerup', (event) => {
      if (drag && !drag.moved) {
        if (this.closeUp === null) {
          const ray = new THREE.Raycaster();
          ray.setFromCamera(
            new THREE.Vector2((event.clientX / canvas.clientWidth) * 2 - 1, 1 - (event.clientY / canvas.clientHeight) * 2),
            camera,
          );
          // Where the tap crosses the upright plane that they stand in.
          const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
          if (hit) this.closeUp = THREE.MathUtils.clamp(Math.round(hit.x / spacing + (count - 1) / 2), 0, count - 1);
        } else {
          this.closeUp = null;
        }
        changed();
      }
      drag = null;
    });
  }
}
