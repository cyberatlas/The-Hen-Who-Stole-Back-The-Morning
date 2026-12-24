import { Vector3, type Camera } from 'three/webgpu';
import { paperBehind } from '../core/paper';

/** A noise written on a scrap of paper, held up where it was made. */
export class NoiseCard {
  private readonly scrap = document.createElement('div');
  private readonly spot = new Vector3();

  constructor(parent: HTMLElement, word: string) {
    this.scrap.className = 'noise';
    this.scrap.textContent = word;
    this.scrap.hidden = true;
    parent.append(this.scrap);
    paperBehind(this.scrap, 'slip');
  }

  update(showing: boolean, at: Vector3, camera: Camera): void {
    this.scrap.hidden = !showing;
    if (!showing) return;
    this.spot.copy(at).project(camera);
    const x = ((this.spot.x + 1) / 2) * document.body.offsetWidth;
    const y = ((1 - this.spot.y) / 2) * document.body.offsetHeight;
    this.scrap.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) rotate(-7deg)`;
  }
}
