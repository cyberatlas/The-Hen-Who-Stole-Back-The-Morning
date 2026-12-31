import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { buildGoose, gooseEyes, gooseJoints, sheets, type GoosePuppet } from '../../src/puppet/goose';
import { GooseBird } from '../../src/puppet/gooseBird';
import { gooseDesigns } from '../../src/puppet/gooseDesigns';
import { goosePose, setGoosePose, STAMP_AT, type GooseAct } from '../../src/puppet/goosePoses';
import { gooseCall, gooseCallNames } from '../../src/puppet/gooseVoice';

const acts: GooseAct[] = [
  'guarding', 'talking', 'honking', 'bellowing', 'balancing', 'sliding', 'offering', 'reading', 'stamping', 'satOn', 'carrying', 'saluting', 'dozing', 'asleep',
];

function triangles(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { index, attributes } = object.geometry as THREE.BufferGeometry;
    count += ((index ?? attributes.position).count / 3) * (object instanceof THREE.InstancedMesh ? object.count : 1);
  });
  return count;
}

const run = (bird: GooseBird, seconds: number, each: () => void = () => {}) => {
  for (let i = 0; i < seconds * 60; i++) {
    bird.update(1 / 60);
    each();
  }
};

const soleOf = (goose: GoosePuppet, name: 'footRight' | 'footLeft') => {
  goose.root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(goose.joints[name], true).min.y;
};

describe.each(gooseDesigns)('$name', (design) => {
  const goose = buildGoose(design);

  it('has every joint, and is about twice a hen with his back at her height', () => {
    for (const name of gooseJoints) expect(goose.joints[name]?.name).toBe(name);
    expect(goose.height).toBeGreaterThan(1.75);
    expect(goose.height).toBeLessThan(2.35);
    goose.root.updateMatrixWorld(true);
    const back = goose.seat.getWorldPosition(new THREE.Vector3()).y;
    expect(back).toBeGreaterThan(0.95);
    expect(back).toBeLessThan(1.25);
  });

  it('has nothing gold on it', () => {
    for (const [part, hex] of Object.entries(design.colors)) {
      const { h, s } = new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      expect(h * 360 > 34 && h * 360 < 62 && s > 0.35, part).toBe(false);
    }
  });

  it('is light enough for an iPad', () => {
    expect(triangles(goose.root)).toBeLessThan(75_000);
  });

  it('holds every pose with one card in each eye, one kind of wing a side, one sheet at most, and a foot on the ground', () => {
    for (const act of acts) for (let pose = 0; pose < 96; pose += 3) {
      setGoosePose(goose, goosePose(act, pose / 12, pose), pose);
      goose.eyes.forEach((cards) => expect(gooseEyes.filter((name) => cards[name].visible)).toHaveLength(1));
      goose.wings.forEach(({ shoulder }, i) => expect(shoulder.visible).toBe(!goose.joints[i ? 'foldedLeft' : 'foldedRight'].visible));
      expect(sheets.filter((name) => goose.sheets[name].visible).length).toBeLessThanOrEqual(1);
      const soles = [soleOf(goose, 'footRight'), soleOf(goose, 'footLeft')];
      expect(Math.abs(Math.min(...soles)), act).toBeLessThan(0.05);
    }
  });

  it('keeps his head where he wants it, whatever his neck is doing', () => {
    const facing = new THREE.Vector3();
    for (const act of ['guarding', 'offering', 'carrying'] as const) {
      setGoosePose(goose, goosePose(act, 0.8, 0), 0);
      goose.root.updateMatrixWorld(true);
      goose.joints.head.getWorldDirection(facing);
      expect(facing.z, act).toBeGreaterThan(0.95);
    }
  });
});

describe('the Colonel, alive', () => {
  it('slides over the ice smoothly without moving his feet, a wing out at both ends, and says when he has arrived', () => {
    const bird = new GooseBird(gooseDesigns[1]);
    const done = vi.fn();
    const seen: string[] = [];
    const target = new THREE.Vector3(3, 0.2, -5);
    bird.slideTo(target, 0.5, done);
    let last = bird.group.position.clone();
    let furthest = 0;
    run(bird, 9, () => {
      if (seen.at(-1) !== bird.act) seen.push(bird.act);
      furthest = Math.max(furthest, last.distanceTo(bird.group.position));
      last = bird.group.position.clone();
      if (bird.sliding) expect(bird.puppet.joints.legRight.rotation.x).toBeCloseTo(0);
    });
    expect(seen).toEqual(['balancing', 'sliding', 'balancing', 'guarding']);
    expect(furthest * 60).toBeLessThan(3.2);
    expect(bird.group.position.distanceTo(target)).toBeLessThan(0.001);
    expect(bird.heading).toBeCloseTo(0.5);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('can carry somebody all the way, and start another slide the moment one is over', () => {
    const bird = new GooseBird(gooseDesigns[0]);
    const home = new THREE.Vector3();
    const seen = new Set<string>();
    bird.slideTo(new THREE.Vector3(2, 0, 0), 0, () => bird.slideTo(home, 0, undefined, 'carrying'), 'carrying');
    run(bird, 8, () => seen.add(bird.act));
    expect([...seen]).toEqual(['carrying']);
    expect(bird.sliding).toBe(false);
    expect(bird.group.position.distanceTo(home)).toBeLessThan(0.001);
  });

  it.each(['honking', 'bellowing', 'stamping', 'saluting'] as const)('goes back on guard by himself after %s', (act) => {
    const bird = new GooseBird(gooseDesigns[2]);
    bird.do(act);
    run(bird, 0.5);
    expect(bird.act).toBe(act);
    run(bird, 3);
    expect(bird.act).toBe('guarding');
  });

  it('leaves his mark only after the foot has come down', () => {
    expect(goosePose('stamping', STAMP_AT - 0.05, 9).sheet).toBe('ground');
    expect(goosePose('stamping', 2.2, 26).sheet).toBe('stamped');
  });

  it('turns his head to follow somebody, and never all the way round', () => {
    const bird = new GooseBird(gooseDesigns[0]);
    const hen = new THREE.Vector3();
    bird.watch(hen);
    const facing = new THREE.Vector3();
    let round = 0;
    let furthest = 0;
    run(bird, 10, () => {
      round += 0.01;
      hen.set(Math.sin(round) * 3, 0, Math.cos(round) * 3);
      bird.group.updateMatrixWorld(true);
      bird.puppet.joints.head.getWorldDirection(facing);
      furthest = Math.max(furthest, Math.abs(Math.atan2(facing.x, facing.z)));
    });
    expect(furthest).toBeGreaterThan(2);
    expect(furthest).toBeLessThan(2.8);
    expect(bird.heading).toBe(0);
  });

  it('brings his words down with him when he lies down', () => {
    const bird = new GooseBird(gooseDesigns[1]);
    run(bird, 0.5);
    const before = bird.speech.y;
    bird.do('asleep');
    run(bird, 1);
    expect(bird.speech.y).toBeLessThan(before - 0.8);
  });

  it('can be paler in the moonlight without changing any other goose', () => {
    const [bird, other] = [new GooseBird(gooseDesigns[0]), new GooseBird(gooseDesigns[0])];
    const reds = (one: GooseBird) => {
      const found: number[] = [];
      one.puppet.joints.body.traverse((object) => {
        if (object instanceof THREE.Mesh) found.push((object.material as THREE.MeshStandardMaterial).color.r);
      });
      return found;
    };
    const before = reds(other);
    bird.pale = 2;
    expect(reds(bird)).not.toEqual(before);
    expect(reds(other)).toEqual(before);
    bird.pale = 1;
    expect(reds(bird)).toEqual(before);
  });
});

describe('his voice', () => {
  it.each(gooseCallNames)('%s never clips, and starts and ends in silence', (name) => {
    const samples = gooseCall(name, 44100);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThan(0.8);
    expect(Math.abs(samples[0])).toBeLessThan(0.001);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
  });
});
