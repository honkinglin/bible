// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isBoolean, isString, oneOf, readStored, writeStored } from './storage';

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('readStored / writeStored', () => {
  it('round-trips JSON values under the app prefix', () => {
    writeStored('theme', 'dark');
    expect(window.localStorage.getItem('bible-insights:theme')).toBe('"dark"');
    expect(readStored('theme', 'light')).toBe('dark');
  });

  it('returns the fallback when nothing is stored', () => {
    expect(readStored('missing', 42)).toBe(42);
  });

  it('returns the fallback for corrupt JSON', () => {
    window.localStorage.setItem('bible-insights:theme', '{not json');
    expect(readStored('theme', 'light')).toBe('light');
  });

  it('returns the fallback when the stored value fails validation', () => {
    writeStored('theme', 'purple');
    expect(readStored('theme', 'light', oneOf('light', 'dark', 'paper'))).toBe('light');
    writeStored('theme', 'paper');
    expect(readStored('theme', 'light', oneOf('light', 'dark', 'paper'))).toBe('paper');
  });

  it('ignores storage errors such as a full quota', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => writeStored('x', 1)).not.toThrow();
  });
});

describe('validators', () => {
  it('check types', () => {
    expect(isString('a')).toBe(true);
    expect(isString(1)).toBe(false);
    expect(isBoolean(false)).toBe(true);
    expect(isBoolean('false')).toBe(false);
    expect(oneOf('a', 'b')(1)).toBe(false);
  });
});
