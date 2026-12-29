import { describe, expect, it } from 'vitest';
import { readParams } from '../../src/core/params';
import { wordsFor } from '../../src/core/testTag';

describe('the tag that says how the tests went', () => {
  it('says so for its own build, and offers a newer one', () => {
    expect(wordsFor({ build: 'a', state: 'testing' }, 'a')).toBe('Still testing');
    expect(wordsFor({ build: 'a', state: 'passed' }, 'a')).toBe('All tests passed');
    expect(wordsFor({ build: 'a', state: 'failed' }, 'a')).toBe('A test failed');
    expect(wordsFor({ build: 'b', state: 'passed' }, 'a')).toBe('Newer preview: tap to load');
  });

  it('says nothing about a report it cannot read', () => {
    expect(wordsFor(null, 'a')).toBeNull();
    expect(wordsFor({ build: 'a' }, 'a')).toBeNull();
  });

  it('is only for previews', () => {
    expect(readParams('?compare=1', '/The-Hen/').preview).toBe(false);
    expect(readParams('', '/The-Hen/pr-preview/pr-1/').preview).toBe(true);
  });
});
