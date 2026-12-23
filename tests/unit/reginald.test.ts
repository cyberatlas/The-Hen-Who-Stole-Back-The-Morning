import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { buildReginald, eyeCards, ROOSTER_HEIGHT, roosterColors, roosterJoints } from '../../src/puppet/reginald';
import { reginaldPose, setPose } from '../../src/puppet/reginaldPoses';
import { throats, voice } from '../../src/puppet/reginaldVoice';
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

describe.each(throats)('his voice, as $name', (throat) => {
  const rate = 44100;
  const beats = ['crow', 'crowLouder', 'mutter'] as const;
  const power = (samples: Float32Array) => samples.reduce((sum, s) => sum + s * s, 0) / samples.length;

  it('never clips, starts and ends in silence, and fits its beat', () => {
    for (const name of beats) {
      const samples = voice(name, rate, throat);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      expect(peak).toBeLessThanOrEqual(0.96);
      expect(Math.abs(samples[0])).toBeLessThan(0.001);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
      expect(samples.length / rate).toBeLessThan(failedCrow.find(({ id }) => id === name)!.seconds + 0.1);
    }
  });

  it('is louder the second time', () => {
    expect(power(voice('crowLouder', rate, throat))).toBeGreaterThan(power(voice('crow', rate, throat)) * 2);
  });

  it('is not muffled: a good part of it lies above 1,500 hertz', () => {
    const samples = voice('crow', rate, throat);
    // A plain high-pass filter, run twice. The first, muffled crow kept 5% here.
    let bright: Float32Array = samples;
    const keep = 1 / (1 + (2 * Math.PI * 1500) / rate);
    for (let pass = 0; pass < 2; pass++) {
      let last = 0;
      let out = 0;
      bright = bright.map((s) => {
        out = keep * (out + s - last);
        last = s;
        return out;
      });
    }
    expect(power(bright) / power(samples)).toBeGreaterThan(0.25);
  });
});
