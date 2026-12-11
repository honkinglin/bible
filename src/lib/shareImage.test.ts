import { describe, expect, it } from 'vitest';
import { wrapText } from './shareImage';

// 每个字符宽 1，maxWidth 就是每行最多的字符数
const ctx = { measureText: (s: string) => ({ width: [...s].length }) } as unknown as CanvasRenderingContext2D;

describe('wrapText', () => {
  it('breaks Chinese text between any two characters', () => {
    expect(wrapText(ctx, '神爱世人甚至将他的独生子赐给他们', 6)).toEqual(['神爱世人甚至', '将他的独生子', '赐给他们']);
  });

  it('breaks English text between words', () => {
    expect(wrapText(ctx, 'For God so loved the world', 10)).toEqual(['For God so', 'loved the', 'world']);
  });

  it('keeps closing punctuation off the start of a line', () => {
    const lines = wrapText(ctx, '神爱世人，甚至将他', 4);
    expect(lines[0]).toBe('神爱世人，');
    expect(lines.every((l) => !'，。、；：？！」'.includes(l[0]))).toBe(true);
  });

  it('keeps opening punctuation off the end of a line', () => {
    const lines = wrapText(ctx, '耶稣说「我就是道路」', 3);
    expect(lines.every((l) => !l.endsWith('「'))).toBe(true);
    expect(lines.join('')).toBe('耶稣说「我就是道路」');
  });

  it('keeps an over-long word on its own line rather than looping', () => {
    expect(wrapText(ctx, 'a supercalifragilistic b', 5)).toEqual(['a', 'supercalifragilistic', 'b']);
  });

  it('returns no lines for empty or blank text', () => {
    expect(wrapText(ctx, '', 10)).toEqual([]);
    expect(wrapText(ctx, '   ', 10)).toEqual([]);
  });
});
