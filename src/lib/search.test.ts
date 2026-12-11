import { describe, expect, it } from 'vitest';
import { hitsOf, wantsPhrase, type PagefindData } from './search';

describe('wantsPhrase', () => {
  it('is true for several English words or two or more Chinese characters', () => {
    expect(wantsPhrase('love your enemies')).toBe(true);
    expect(wantsPhrase('仇敌')).toBe(true);
    expect(wantsPhrase('要爱 仇敌')).toBe(true);
  });

  it('is false for a single word or character', () => {
    expect(wantsPhrase('love')).toBe(false);
    expect(wantsPhrase('爱')).toBe(false);
  });
});

const page = (anchors: PagefindData['anchors'], excerpt = 'excerpt'): PagefindData => ({
  meta: { ref: 'john/3' },
  plain_excerpt: excerpt,
  excerpt,
  anchors,
  locations: [],
});

const anchor = (id: string, location: number, text = '') => ({ element: 'p', id, location, text });

describe('hitsOf', () => {
  const data = page([
    anchor('verse-17', 200, '因为神差他的儿子降世 For God did not send His Son'),
    anchor('verse-16', 100, '神爱世人 For God so loved the world'),
    anchor('notes', 300, '一分钟导读'),
    anchor('q1', 400, '为什么要重生？'),
  ]);

  it('maps each location to the anchor it falls under and splits zh/en', () => {
    expect(hitsOf(data, [105])).toEqual([{ kind: 'verse', verse: 16, zh: '神爱世人', en: 'For God so loved the world' }]);
  });

  it('groups several matches in the same verse, keeping first-match order', () => {
    const hits = hitsOf(data, [210, 105, 220, 110]);
    expect(hits.map((h) => (h.kind === 'verse' ? h.verse : h.label))).toEqual([17, 16]);
  });

  it('skips locations before the first anchor', () => {
    expect(hitsOf(data, [5])).toEqual([]);
  });

  it('labels note sections and attaches the excerpt only to the first', () => {
    const hits = hitsOf(data, [310, 410]);
    expect(hits).toEqual([
      { kind: 'notes', label: '一分钟导读', excerpt: 'excerpt' },
      { kind: 'notes', label: '为什么要重生？' },
    ]);
  });

  it('returns at most three hits', () => {
    expect(hitsOf(data, [105, 205, 305, 405])).toHaveLength(3);
  });

  it('handles a verse with no English text', () => {
    const d = page([anchor('verse-37', 0, '腓利说：只要你全心相信')]);
    expect(hitsOf(d, [1])).toEqual([{ kind: 'verse', verse: 37, zh: '腓利说：只要你全心相信', en: '' }]);
  });
});
