import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { buildOwl, owlEyes, owlJoints, OWL_HIP } from '../../src/puppet/owl';
import { OwlBird, OWL_TALL } from '../../src/puppet/owlBird';
import { owlCall, owlCallNames } from '../../src/puppet/owlCalls';
import { owlDesigns } from '../../src/puppet/owlDesigns';
import { owlPose, setOwlPose, type OwlAct } from '../../src/puppet/owlPoses';

const acts: OwlAct[] = ['perched', 'talking', 'sorry', 'dozing', 'asleep', 'waking', 'crouching', 'flying', 'gliding', 'landing', 'swooping'];

function triangles(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { index, attributes } = object.geometry as THREE.BufferGeometry;
    count += ((index ?? attributes.position).count / 3) * (object instanceof THREE.InstancedMesh ? object.count : 1);
  });
  return count;
}

describe.each(owlDesigns)('$name', (design) => {
  const owl = buildOwl(design);

  it('has every joint, and stands on the ground at its stated height', () => {
    for (const name of owlJoints) expect(owl.joints[name]?.name).toBe(name);
    const skull = owl.joints.head;
    owl.root.updateMatrixWorld(true);
    expect(Math.abs(new THREE.Box3().setFromObject(owl.joints.legRight, true).min.y)).toBeLessThan(0.04);
    const top = skull.getWorldPosition(new THREE.Vector3()).y + design.head.high * 1.55;
    expect(top).toBeCloseTo(owl.height);
  });

  it('has nothing gold on it', () => {
    for (const [part, hex] of Object.entries(design.colors)) {
      const { h, s } = new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      expect(h * 360 > 34 && h * 360 < 62 && s > 0.35, part).toBe(false);
    }
  });

  it('is light enough for an iPad', () => {
    expect(triangles(owl.root)).toBeLessThan(60_000);
  });

  it('holds every pose with one card in each eye and one kind of wing', () => {
    for (const act of acts) for (let pose = 0; pose < 180; pose += 3) {
      setOwlPose(owl, owlPose(act, pose / 12, pose), pose);
      owl.eyes.forEach((cards) => expect(owlEyes.filter((name) => cards[name].visible)).toHaveLength(1));
      owl.wings.forEach(({ shoulder }, i) => expect(shoulder.visible).toBe(!owl.joints[i ? 'foldedLeft' : 'foldedRight'].visible));
    }
    setOwlPose(owl, owlPose('perched', 0, 0), 0);
    expect(owl.joints.body.position.y).toBeCloseTo(OWL_HIP);
  });
});

describe('the Owl, alive', () => {
  const run = (bird: OwlBird, seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      bird.update(1 / 60);
      each();
    }
  };

  it('is much larger than a hen', () => {
    expect(OWL_TALL).toBeGreaterThan(1.5);
  });

  it('flies to a place smoothly, brakes, and sits down facing the way it was told', () => {
    const bird = new OwlBird(owlDesigns[0]);
    const done = vi.fn();
    const seen = new Set<string>();
    const target = new THREE.Vector3(6, 1.7, -8);
    bird.flyTo([new THREE.Vector3(3, 4, -3), target], 0.5, done);
    let last = bird.group.position.clone();
    let furthest = 0;
    run(bird, 8, () => {
      seen.add(bird.act);
      furthest = Math.max(furthest, last.distanceTo(bird.group.position));
      last = bird.group.position.clone();
    });
    expect([...seen]).toEqual(expect.arrayContaining(['crouching', 'flying', 'landing', 'perched']));
    expect(furthest * 60).toBeLessThan(12);
    expect(bird.group.position.distanceTo(target)).toBeLessThan(0.001);
    expect(bird.heading).toBeCloseTo(0.5);
    expect(bird.act).toBe('perched');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('lands a swoop on time, and only says so once', () => {
    const bird = new OwlBird(owlDesigns[1]);
    bird.place(new THREE.Vector3(0, 5, -4), 0);
    const done = vi.fn();
    bird.swoop(new THREE.Vector3(0, 0, 1), 0.55, done);
    run(bird, 0.5);
    expect(done).not.toHaveBeenCalled();
    run(bird, 0.2);
    expect(done).toHaveBeenCalledTimes(1);
    expect(bird.group.position.z).toBeCloseTo(1);
  });

  it('can be paler in the moonlight without changing any other Owl, and goes back to its true colours', () => {
    const [bird, other] = [new OwlBird(owlDesigns[0]), new OwlBird(owlDesigns[0])];
    const colors = (one: OwlBird) => {
      const found: number[] = [];
      one.group.traverse((object) => {
        if (object instanceof THREE.Mesh) found.push((object.material as THREE.MeshStandardMaterial).color.r);
      });
      return found;
    };
    const before = colors(bird);
    bird.pale = 2;
    colors(bird).forEach((red, i) => expect(red).toBeCloseTo(before[i] * 2));
    expect(colors(other)).toEqual(before);
    bird.pale = 1;
    expect(colors(bird)).toEqual(before);
  });

  it('can start another flight as soon as one is over', () => {
    const bird = new OwlBird(owlDesigns[2]);
    const home = new THREE.Vector3(0, 0, 0);
    bird.flyTo([new THREE.Vector3(3, 2, 0)], 0, () => bird.flyTo([home], 0));
    run(bird, 9);
    expect(bird.flying).toBe(false);
    expect(bird.group.position.distanceTo(home)).toBeLessThan(0.001);
  });

  it('turns its head and not its feet to follow a light, and never unscrews it', () => {
    const bird = new OwlBird(owlDesigns[0]);
    const light = new THREE.Vector3();
    bird.watch(light);
    let round = 0;
    let furthest = 0;
    run(bird, 12, () => {
      round += 0.01;
      light.set(Math.sin(round) * 3, 0, Math.cos(round) * 3);
      furthest = Math.max(furthest, Math.abs(bird.puppet.joints.head.rotation.y));
    });
    expect(furthest).toBeGreaterThan(2);
    expect(furthest).toBeLessThan(3);
    expect(bird.heading).toBe(0);
  });
});

describe('its voice', () => {
  it.each(owlCallNames)('%s never clips, and starts and ends in silence', (name) => {
    const samples = owlCall(name, 44100);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThan(0.6);
    expect(Math.abs(samples[0])).toBeLessThan(0.001);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
  });
});
