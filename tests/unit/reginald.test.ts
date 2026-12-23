import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { buildReginald, eyeCards, ROOSTER_HEIGHT, roosterColors, roosterJoints } from '../../src/puppet/reginald';
import { reginaldPose, setPose } from '../../src/puppet/reginaldPoses';
import { reginaldSounds, voice, type ReginaldSound } from '../../src/puppet/reginaldVoice';
import { failedCrow } from '../../src/story/failedCrow';
import { Performance } from '../../src/story/performance';

describe('Reginald', () => {
  const rooster = buildReginald();

  it('has every joint, and stands on the ground at his stated height', () => {
    for (const name of roosterJoints) expect(rooster.joints[name]?.name).toBe(name);
    const box = new THREE.Box3().setFromObject(rooster.root, true);
    expect(Math.abs(box.min.y)).toBeLessThan(0.02);
    expect(Math.abs(box.max.y - ROOSTER_HEIGHT)).toBeLessThan(0.05);
  });

  it('has nothing gold on him', () => {
    for (const [part, hex] of Object.entries(roosterColors)) {
      const { h, s } = new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
      expect(h * 360 > 34 && h * 360 < 62 && s > 0.35, part).toBe(false);
    }
  });

  it('shows one eye card at a time, and never drifts from his spot', () => {
    const scene = new Performance(failedCrow);
    for (let pose = 0; pose < 400; pose++) {
      const at = pose / 12;
      const target = reginaldPose(at < scene.length ? scene.at(at) : null, pose, at >= scene.length);
      setPose(rooster, target, pose);
      for (const side of ['right', 'left'] as const) {
        expect(eyeCards.filter((name) => rooster.eyes[side][name].visible)).toHaveLength(1);
      }
    }
    setPose(rooster, reginaldPose(null, 0), 0);
    expect(rooster.joints.body.position.y).toBeCloseTo(0.72);
  });

  it('makes no two poses exactly alike', () => {
    setPose(rooster, reginaldPose(null, 1), 1);
    const before = rooster.joints.neck.rotation.z;
    setPose(rooster, reginaldPose(null, 2), 2);
    expect(rooster.joints.neck.rotation.z).not.toBe(before);
  });
});

describe('the failed crow', () => {
  it('goes crow, nothing, louder crow, nothing, excuse', () => {
    const beats: string[] = [];
    const done = vi.fn();
    const scene = new Performance(failedCrow, ({ id }) => beats.push(id));
    expect(scene.start(done)).toBe(true);
    for (let i = 0; i < 60 * 20; i++) scene.advance(1 / 60);
    expect(beats).toEqual(failedCrow.map(({ id }) => id));
    expect(beats.indexOf('crow')).toBeLessThan(beats.indexOf('wait'));
    expect(beats.indexOf('crowLouder')).toBeLessThan(beats.indexOf('waitLonger'));
    expect(done).toHaveBeenCalledTimes(1);
    expect(scene.playing).toBe(false);
  });

  it('cannot be started twice at once, but can be seen again', () => {
    const scene = new Performance(failedCrow);
    scene.start();
    expect(scene.start()).toBe(false);
    scene.advance(scene.length);
    expect(scene.start()).toBe(true);
  });

  it('keeps every line short', () => {
    for (const { card } of failedCrow) {
      expect(card?.lines.length ?? 0).toBeLessThanOrEqual(2);
      for (const line of card?.lines ?? []) expect(line.length).toBeLessThanOrEqual(28);
    }
  });
});

describe('his voice', () => {
  const rate = 44100;
  const beatOf: Record<ReginaldSound, string> = { crow: 'crow', crowLouder: 'crowLouder', mutter: 'mutter' };
  const energy = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);

  it('never clips, starts and ends in silence, and fits its beat', () => {
    for (const name of Object.keys(reginaldSounds) as ReginaldSound[]) {
      const samples = voice(name, rate);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      expect(peak).toBeCloseTo(reginaldSounds[name].volume);
      expect(Math.abs(samples[0])).toBeLessThan(0.001);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
      expect(samples.length / rate).toBeLessThan(failedCrow.find(({ id }) => id === beatOf[name])!.seconds + 0.1);
    }
  });

  it('is louder the second time', () => {
    expect(energy(voice('crowLouder', rate))).toBeGreaterThan(energy(voice('crow', rate)) * 1.5);
  });
});
