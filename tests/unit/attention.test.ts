import { describe, expect, it } from 'vitest';
import { Attention } from '../../src/core/attention';

const maude = { x: 0, z: 2 };
const near = { x: 0, z: -2 };

describe('the camera’s attention', () => {
  it('stays on Maude until someone has something to say', () => {
    expect(new Attention().between(maude, near)).toEqual(maude);
  });
  it('turns to take in both, and turns back', () => {
    const attention = new Attention();
    for (let i = 0; i < 120; i++) attention.turn(true, 1 / 60);
    const { z } = attention.between(maude, near);
    expect(z).toBeLessThan(0);
    expect(z).toBeGreaterThan(near.z);
    for (let i = 0; i < 120; i++) attention.turn(false, 1 / 60);
    expect(attention.between(maude, near)).toEqual(maude);
  });
  it('never leaves Maude behind when she walks off', () => {
    expect(new Attention(1).between(maude, { x: 0, z: -5 })).toEqual(maude);
  });
});
