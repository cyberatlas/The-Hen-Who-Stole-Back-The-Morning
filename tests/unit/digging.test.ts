import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { Ground } from '../../src/core/collide';
import { Digging, EARTH } from '../../src/core/digging';
import { DugSnow } from '../../src/rooms/digging/dugSnow';
import { FINDS, Finds } from '../../src/rooms/digging/finds';
import { isLoose } from '../../src/rooms/yard/ground';
import { errand, farm } from '../../src/rooms/yard/layout';
import { wickLines } from '../../src/story/wickLines';

const field = (): Ground => ({ bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, solids: [] });
const HERE = { x: 0, z: 0 };
const dig = (digging: Digging, at = HERE, kicks = 6) => Array.from({ length: kicks }, () => digging.scratch(at, 0));

describe('digging in the snow', () => {
  it('goes deeper with each kick, down to the ground and no further', () => {
    const digging = new Digging(field());
    let last = 0;
    for (let kick = 1; kick <= 6; kick++) {
      const done = digging.scratch(HERE, 0)!;
      expect(digging.shape(HERE)).toBeLessThan(last);
      last = digging.shape(HERE);
      expect(done.finished).toBe(kick === 6);
    }
    expect(last).toBeLessThan(-EARTH);
    expect(digging.scratch(HERE, 0)).toBeNull();
    expect(digging.hollows).toHaveLength(1);
    // Behind her lies what she threw out, and far away nothing has changed.
    expect(digging.shape({ x: 0, z: -0.95 })).toBeGreaterThan(0.03);
    expect(digging.shape({ x: 3, z: 0 })).toBe(0);
  });
  it('lets her sink smoothly, to stand on the ground', () => {
    const digging = new Digging(field());
    dig(digging);
    expect(digging.standing(HERE)).toBeCloseTo(0);
    let last = 0;
    for (let i = 0; i < 60; i++) {
      digging.update(1 / 60);
      const now = digging.standing(HERE);
      expect(last - now).toBeLessThan(0.03);
      last = now;
    }
    expect(last).toBe(-EARTH);
  });
  it('makes a trench of neighbouring hollows, without piling one up in the next', () => {
    const digging = new Digging(field());
    for (const z of [0, 0.5, 1]) dig(digging, { x: 0, z });
    expect(digging.hollows).toHaveLength(3);
    for (let z = 0; z <= 1; z += 0.1) expect(digging.shape({ x: 0, z })).toBeLessThan(-0.1);
  });
  it('keeps clear of what stands in the snow, and off hard ground', () => {
    const ground = field();
    ground.solids.push({ kind: 'circle', x: 0.5, z: 0, radius: 0.1 });
    const digging = new Digging(ground, ({ x }) => x < 5);
    expect(digging.scratch(HERE, 0)!.hollow.spot.x).toBeCloseTo(-0.1);
    expect(digging.scratch({ x: 6, z: 0 }, 0)).toBeNull();
  });
  it('fills in the oldest hollows, and never one of the story’s', () => {
    const digging = new Digging(field());
    digging.add({ name: 'gate', spot: { x: 0, z: 5 }, reach: 1, radius: 1, depth: 0.3, kicks: 2 });
    dig(digging, { x: 0, z: 5 }, 2);
    for (let i = 0; i < 45; i++) digging.scratch({ x: -18 + (i % 15) * 2.4, z: -10 + Math.floor(i / 15) * 3 }, 0);
    expect(digging.hollows).toHaveLength(41);
    expect(digging.isDug('gate')).toBe(true);
  });
});

describe('a place that is meant to be dug', () => {
  const gate = (dug = vi.fn(), open = () => true) => ({ name: 'gate', spot: { x: 0, z: 1 }, reach: 1.3, radius: 0.9, depth: 0.3, kicks: 4, dug, open });

  it('takes every kick from nearby, even through something solid, and says once that it is done', () => {
    const ground = field();
    ground.solids.push({ kind: 'box', minX: -3, maxX: 3, minZ: 0.9, maxZ: 1.1 });
    const digging = new Digging(ground, () => false);
    const place = gate();
    digging.add(place);
    expect(digging.placeNear(HERE)).toBe(place);
    expect(digging.placeNear({ x: 0, z: -1 })).toBeNull();
    dig(digging, HERE, 8);
    expect(place.dug).toHaveBeenCalledOnce();
    expect(digging.isDug('gate')).toBe(true);
    expect(digging.shape({ x: 0, z: 1 })).toBeCloseTo(-0.3);
    expect(digging.placeNear(HERE)).toBeNull();
  });
  it('can wait until the story is ready, or be dug already when a game is opened again', () => {
    const digging = new Digging(field());
    let ready = false;
    const place = gate(vi.fn(), () => ready);
    digging.add(place);
    expect(digging.placeNear(HERE)).toBeNull();
    ready = true;
    expect(digging.placeNear(HERE)).toBe(place);
    digging.clear('gate');
    expect(digging.isDug('gate')).toBe(true);
    expect(digging.standing({ x: 0, z: 1 })).toBe(-EARTH);
    expect(place.dug).not.toHaveBeenCalled();
  });
});

describe('the sheet of snow', () => {
  it('is pushed down where she digs, and stays as it was everywhere else', () => {
    const shape = new THREE.PlaneGeometry(6, 6, 40, 40).rotateX(-Math.PI / 2);
    const count = shape.getAttribute('position').count;
    shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    const digging = new Digging(field());
    const snow = new DugSnow(new THREE.Mesh(shape), digging, { x: 4, z: 2 }, () => 0);
    dig(digging, { x: 4, z: 2 });
    snow.update();
    const [points, normals] = [shape.getAttribute('position'), shape.getAttribute('normal')];
    let deepest = 0;
    for (let i = 0; i < count; i++) {
      const away = Math.hypot(points.getX(i), points.getZ(i));
      if (points.getY(i) < deepest) deepest = points.getY(i);
      if (points.getY(i) < -0.1) expect(away).toBeLessThan(0.75);
      if (away > 2) expect(points.getY(i)).toBeCloseTo(0, 6);
      expect(normals.getY(i)).toBeGreaterThan(0.3);
    }
    expect(deepest).toBeLessThan(-EARTH);
  });
});

describe('what turns up', () => {
  it('comes out of every other hollow, lands beside her and answers a peck', () => {
    const ground = field();
    const knock = vi.fn();
    const finds = new Finds(ground, () => 0, knock);
    const kick = { spot: HERE, heading: 0, foot: 'right' as const };
    const turned = Array.from({ length: 10 }, () => {
      const name = finds.turnUp(kick);
      for (let i = 0; i < 60; i++) finds.update(1 / 60);
      return name;
    });
    expect(turned.filter(Boolean)).toEqual(FINDS.map(({ name }) => name));
    expect(turned[0]).not.toBeNull();
    expect(turned[1]).toBeNull();
    const [worm] = finds.fixtures;
    expect(Math.hypot(worm.spot.x, worm.spot.z)).toBeGreaterThan(0.6);
    expect(worm.answers(null)).toBe(true);
    worm.peck();
    expect(knock).toHaveBeenCalledExactlyOnceWith('worm');
  });
  it('gets a remark from Wick, each of them', () => {
    for (const { name } of FINDS) expect(wickLines).toHaveProperty(`${name}Found`);
  });
});

describe('where the yard can be dug', () => {
  it('is out in the open, not on boards, on the small handprints or behind the logs', () => {
    expect(isLoose({ x: 1.5, z: -10 })).toBe(true);
    expect(isLoose({ x: 0, z: -1 })).toBe(false);
    const [x, z] = errand.prints.path[2];
    expect(isLoose({ x, z })).toBe(false);
    const [logsX, logsZ] = farm.woodpile.at;
    expect(isLoose({ x: logsX - 1.2, z: logsZ - 1 })).toBe(false);
  });
});
