// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import booksJson from '../../public/data/books.json';
import type { BookMeta } from '../types/bible';

const books = booksJson as BookMeta[];
const STORAGE_KEY = 'bible-insights:bookmarks';

/** 每个测试重新载入模块，让模块级的书签从 localStorage 重新读取 */
async function load() {
  vi.resetModules();
  return import('./bookmarks');
}

beforeEach(() => localStorage.clear());

describe('parseBookmarks', () => {
  it('drops malformed entries and duplicates but keeps the rest', async () => {
    const { parseBookmarks } = await load();
    const good = { bookId: 'john', chapter: 3, verse: 16, added: 1 };
    expect(
      parseBookmarks([good, { bookId: 'john', chapter: 3 }, null, 'x', { ...good, added: 2 }, { bookId: 'ps', chapter: 1.5, verse: 1, added: 1 }]),
    ).toEqual([good]);
    expect(parseBookmarks({})).toEqual([]);
  });
});

describe('toggleBookmark', () => {
  it('adds, then removes, and saves to localStorage', async () => {
    const m = await load();
    expect(m.toggleBookmark('john', 3, 16, 100)).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([{ bookId: 'john', chapter: 3, verse: 16, added: 100 }]);
    expect(m.toggleBookmark('john', 3, 16)).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
  });

  it('survives a reload', async () => {
    (await load()).toggleBookmark('psalms', 23, 1, 5);
    const m = await load();
    const { result } = await renderHook(m.useBookmarks);
    expect(m.isBookmarked(result, 'psalms', 23, 1)).toBe(true);
    expect(m.isBookmarked(result, 'psalms', 23, 2)).toBe(false);
  });

  it('ignores a corrupt stored value', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const m = await load();
    expect(m.toggleBookmark('mark', 1, 1, 1)).toBe(true);
  });
});

describe('removeBookmark / restoreBookmark', () => {
  it('restores a removed bookmark with its original time, once', async () => {
    const m = await load();
    m.toggleBookmark('john', 1, 1, 7);
    const b = { bookId: 'john', chapter: 1, verse: 1, added: 7 };
    m.removeBookmark(b);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
    m.restoreBookmark(b);
    m.restoreBookmark(b);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([b]);
  });
});

describe('sortBookmarks', () => {
  const list = [
    { bookId: 'john', chapter: 3, verse: 16, added: 2 },
    { bookId: 'genesis', chapter: 1, verse: 1, added: 3 },
    { bookId: 'john', chapter: 1, verse: 14, added: 1 },
    { bookId: 'john', chapter: 3, verse: 5, added: 4 },
  ];
  const keys = (l: typeof list) => l.map((b) => `${b.bookId} ${b.chapter}:${b.verse}`);

  it('sorts newest first', async () => {
    const { sortBookmarks } = await load();
    expect(keys(sortBookmarks(list, 'recent', books))).toEqual(['john 3:5', 'genesis 1:1', 'john 3:16', 'john 1:14']);
  });

  it('sorts in Bible order', async () => {
    const { sortBookmarks } = await load();
    expect(keys(sortBookmarks(list, 'bible', books))).toEqual(['genesis 1:1', 'john 1:14', 'john 3:5', 'john 3:16']);
  });

  it('does not mutate the input', async () => {
    const { sortBookmarks } = await load();
    const copy = [...list];
    sortBookmarks(list, 'bible', books);
    expect(list).toEqual(copy);
  });
});

/** 不引入 @testing-library：用 React 渲染一次取出 hook 的返回值 */
async function renderHook<T>(hook: () => T): Promise<{ result: T }> {
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { act } = React;
  let result!: T;
  const Probe = () => {
    result = hook();
    return null;
  };
  const root = createRoot(document.createElement('div'));
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await act(async () => root.render(React.createElement(Probe)));
  root.unmount();
  return { result };
}
