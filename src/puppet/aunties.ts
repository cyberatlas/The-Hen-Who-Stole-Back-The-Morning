import * as THREE from 'three/webgpu';
import type { AuntieName } from '../story/auntieLines';
import { Form, paper, seeded, wire } from './craft';
import { designs, henColors, type MaudeDesign } from './designs';
import { buildMaude, type Puppet } from './maude';
import { Poser } from './poses';

const byId = (id: string) => designs.find((design) => design.id === id)!;

/**
 * The three hens on the top roost. Dot and Fern are cut from the two designs that
 * Maude did not become, and Pearl from her own. No gold: pale parts lean lilac.
 */
export const auntieDesigns: Record<AuntieName, MaudeDesign> = {
  /** Round, speckled and certain. */
  dot: {
    ...byId('grudge'),
    id: 'dot', name: 'Auntie Dot', motto: 'Has decided.',
    skin: 'feathers', chest: 0.99,
    colors: {
      ...henColors, chestnut: 0x6e6c7e, belly: 0xa5a3b4, neck: 0x55536a, tailTip: 0xc9c7d6, beak: 0x8c8088,
      speckle: { color: 0xd6d4e0, share: 0.36 },
    },
  },
  /** Long, thin, and has seen something. */
  fern: {
    ...byId('errand'),
    id: 'fern', name: 'Auntie Fern', motto: 'Heard that too.',
    skin: 'feathers', chest: 0.99,
    // Wide-eyed, where Maude scowls.
    eye: { ...byId('errand').eye, radius: 0.072, pupil: 0.34, look: [0.1, 0.05] },
    lids: [{ cover: 0.12, scowl: -0.2 }, { cover: 0.18, scowl: -0.2 }],
    colors: { ...henColors, chestnut: 0x5c4350, belly: 0x826673, neck: 0x3f2c38, tailTip: 0x9a8694, beak: 0x8c7a80 },
  },
  /** White and fluffy, and elsewhere. */
  pearl: {
    ...byId('loaf'),
    id: 'pearl', name: 'Auntie Pearl', motto: 'Means well.',
    chest: 0.99,
    neck: { ...byId('loaf').neck, ruff: true },
    lids: [{ cover: 0.6, scowl: -0.3 }, { cover: 0.6, scowl: -0.3 }],
    tail: { ...byId('loaf').tail, length: 0.3, raise: 0.95 },
    colors: { ...henColors, chestnut: 0xc6c2d2, belly: 0xdedbe8, neck: 0xd3cfdd, tailTip: 0xeceaf3, beak: 0xa8989c },
  },
};

export interface Auntie {
  /** Its origin is the top of the pole, right under her. */
  root: THREE.Group;
  puppet: Puppet;
  poser: Poser;
}

/** What one of them is up to. */
export interface AuntieMood {
  /** Turn and tip of her head, in radians, away from straight ahead. */
  look: number;
  tip: number;
  tilt: number;
  /** The beak goes as she talks. */
  talking: boolean;
  /** Poses since somebody shook the roost, or null. */
  shaken: number | null;
  /** Down with her head and eyes shut, until the noise is over. */
  braced: boolean;
}

/** How deep a sitting hen settles over the pole. */
const OVERHANG = 0.1;

/** One Auntie sitting on a pole, `size` units tall if she stood up. */
export function buildAuntie(name: AuntieName, size: number, poleRadius: number): Auntie {
  const design = auntieDesigns[name];
  const puppet = buildMaude(design);
  const { hipRight, hipLeft } = puppet.joints;
  // Her legs are folded away in her feathers. Only the toes show.
  hipRight.visible = hipLeft.visible = false;
  puppet.root.updateMatrixWorld(true);
  const tall = new THREE.Box3().setFromObject(puppet.joints.comb, true).max.y;
  const scale = size / tall;
  puppet.root.scale.setScalar(scale);

  // Small pieces throw no shadow anybody would miss, and each one costs the iPad a drawing.
  puppet.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
    object.geometry.computeBoundingSphere();
    if (object.geometry.boundingSphere!.radius < 0.12) object.castShadow = false;
  });

  const poser = new Poser(puppet);
  const root = new THREE.Group();
  root.name = name;
  const belly = new Form(design.body).point(0.5, Math.PI).y;
  puppet.root.position.y = -(belly + OVERHANG) * scale;
  root.add(puppet.root, ...toes(design, scale, poleRadius));
  return { root, puppet, poser };
}

/** Three wire toes a side, bent over the front of the pole. */
function toes({ leg }: MaudeDesign, scale: number, pole: number): THREE.Mesh[] {
  const material = paper(henColors.leg);
  return [-1, 1].flatMap((side) => [-1, 0, 1].map((toe) => {
    const x = side * leg.at[0] * scale + toe * 0.04;
    return wire(new THREE.Vector3(x * 0.96, 0.005, pole * 0.4), new THREE.Vector3(x, -pole * 1.1, pole * 1.12), 0.013, material);
  }));
}

/** Two flaps, less each time, then she shuffles back down. */
const FLAP = [0.9, 0.25, 0.8, 0.2, 0.5, 0.1, 0.2, 0];
const LIFT = [0.05, 0.1, 0.05, 0.07, 0.02, 0.03, 0, 0];
/** Poses the shake takes, from one end of the pole to the last hen settling. */
export const SHAKE_POSES = FLAP.length;

/** Puts her in one pose. The same pose number and mood always give the same one. */
export function poseAuntie({ poser }: Auntie, name: AuntieName, pose: number, mood: AuntieMood): void {
  const seed = { dot: 1, fern: 2, pearl: 3 }[name];
  const rand = seeded((pose % 100_000) * 7919 + seed * 104_729);
  for (let i = 0; i < 3; i++) rand();
  const touch = (size: number) => (rand() - 0.5) * 2 * size;
  const { look, tip, tilt, talking, braced } = mood;
  const shake = mood.shaken !== null && mood.shaken >= 0 ? mood.shaken : FLAP.length;
  const flap = FLAP[shake] ?? 0;
  const breath = Math.sin((pose / 26) * Math.PI * 2 + seed * 2) * 0.012;
  // Talking, her head bobs with the words.
  const bob = talking && pose % 4 < 2 ? 0.07 : 0;
  const duck = braced ? 1 : 0;
  poser.show({
    spread: 0,
    lift: (LIFT[shake] ?? 0) - duck * 0.03,
    eyesShut: braced || shake === 1 || (pose + seed * 17) % 47 < 2 || (pose + seed * 31) % 103 === 50,
    turns: {
      body: [breath + touch(0.008), look * 0.12, touch(0.01) + (flap ? (shake % 2 ? 0.06 : -0.06) : 0)],
      neck: [duck * 0.4 - flap * 0.15 + bob * 0.6 + touch(0.012), look * 0.4, 0],
      head: [tip + duck * 0.2 + bob + touch(0.012), look * 0.48, tilt + touch(0.012)],
      jaw: [talking && pose % 4 < 2 ? 0.34 : 0, 0, 0],
      comb: [0, 0, touch(0.04) + (flap ? 0.12 * (shake % 2 ? 1 : -1) : 0)],
      wattleRight: [touch(0.05) - bob, 0, 0],
      wattleLeft: [touch(0.05) - bob, 0, 0],
      wingRight: [flap * 0.4, 0, flap + duck * 0.12],
      wingLeft: [flap * 0.4, 0, -flap - duck * 0.12],
      tail: [touch(0.015) - flap * 0.2, 0, 0],
    },
  });
}
