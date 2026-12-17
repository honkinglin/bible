/**
 * 书签：读者标记的经节，只保存在浏览器里（localStorage 的 bookmarks），不需要账号。
 * 和读经计划一样用一个模块级的 store，书签页、阅读页和页头共用同一份数据。
 */
import { useSyncExternalStore } from 'react';
import type { BookMeta } from '../types/bible';
import { readStored, writeStored } from './storage';

export interface Bookmark {
  bookId: string;
  chapter: number;
  verse: number;
  /** 加入时间（毫秒时间戳），用于「最近添加」排序 */
  added: number;
}

const KEY = 'bookmarks';

const isBookmark = (v: unknown): v is Bookmark => {
  const b = v as Bookmark;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof b.bookId === 'string' &&
    Number.isInteger(b.chapter) &&
    Number.isInteger(b.verse) &&
    typeof b.added === 'number'
  );
};

/** 存储里有坏数据时只丢掉坏的那几条，不清空全部书签 */
export function parseBookmarks(raw: unknown): Bookmark[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((b): b is Bookmark => {
    if (!isBookmark(b)) return false;
    const key = bookmarkKey(b);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const bookmarkKey = (b: { bookId: string; chapter: number; verse: number }) => `${b.bookId}/${b.chapter}/${b.verse}`;

let bookmarks: Bookmark[] = parseBookmarks(readStored<unknown>(KEY, []));
const listeners = new Set<() => void>();

function setBookmarks(next: Bookmark[]) {
  bookmarks = next;
  writeStored(KEY, next);
  listeners.forEach((l) => l());
}

// 另一个标签页改了书签时同步过来
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== null && !e.key.endsWith(KEY)) return;
    bookmarks = parseBookmarks(readStored<unknown>(KEY, []));
    listeners.forEach((l) => l());
  });
}

export function useBookmarks(): Bookmark[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => bookmarks,
  );
}

export function isBookmarked(list: Bookmark[], bookId: string, chapter: number, verse: number): boolean {
  const key = bookmarkKey({ bookId, chapter, verse });
  return list.some((b) => bookmarkKey(b) === key);
}

/** 加上或去掉一个书签，返回操作后是否已加上 */
export function toggleBookmark(bookId: string, chapter: number, verse: number, now = Date.now()): boolean {
  const key = bookmarkKey({ bookId, chapter, verse });
  if (bookmarks.some((b) => bookmarkKey(b) === key)) {
    setBookmarks(bookmarks.filter((b) => bookmarkKey(b) !== key));
    return false;
  }
  setBookmarks([...bookmarks, { bookId, chapter, verse, added: now }]);
  return true;
}

export function removeBookmark(b: Bookmark) {
  const key = bookmarkKey(b);
  setBookmarks(bookmarks.filter((x) => bookmarkKey(x) !== key));
}

/** 撤销删除：放回原来的位置和时间 */
export function restoreBookmark(b: Bookmark) {
  if (bookmarks.some((x) => bookmarkKey(x) === bookmarkKey(b))) return;
  setBookmarks([...bookmarks, b]);
}

export type BookmarkOrder = 'recent' | 'bible';

/** recent：最近加的在前；bible：按圣经书卷、章、节的顺序 */
export function sortBookmarks(list: Bookmark[], order: BookmarkOrder, books: BookMeta[]): Bookmark[] {
  if (order === 'recent') return [...list].sort((a, b) => b.added - a.added);
  const index = new Map(books.map((b, i) => [b.id, i]));
  const pos = (id: string) => index.get(id) ?? Number.MAX_SAFE_INTEGER;
  return [...list].sort((a, b) => pos(a.bookId) - pos(b.bookId) || a.chapter - b.chapter || a.verse - b.verse);
}
