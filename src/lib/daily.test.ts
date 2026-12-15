import { describe, expect, it } from 'vitest';
import { dailyIndex } from './daily';

describe('dailyIndex', () => {
  it('changes by one each day and wraps around', () => {
    expect(dailyIndex(10, '2026-01-01')).toBe(0);
    expect(dailyIndex(10, '2026-01-02')).toBe(1);
    expect(dailyIndex(10, '2026-01-11')).toBe(0);
    expect(dailyIndex(84, '2026-12-31')).toBe(364 % 84);
  });

  it('works for dates before the reference day', () => {
    expect(dailyIndex(10, '2025-12-31')).toBe(9);
  });

  it('is -1 when there is nothing to pick', () => {
    expect(dailyIndex(0, '2026-01-01')).toBe(-1);
  });
});
