import { useSyncExternalStore } from 'react';

/**
 * 极简路由：URL 形如 /john/3 或 /john/3/16（第 16 节）；独立页面如 /about。
 * 不引入 react-router，够用且零依赖。
 */
export type Page = 'reader' | 'about' | 'review';

/** 独立页面的路径（不会和书卷 id 冲突） */
export const PAGE_PATHS: Record<Exclude<Page, 'reader'>, string> = { about: '/about', review: '/review' };

export interface Route {
  page: Page;
  bookId: string | null;
  chapter: number | null;
  verse: number | null;
}

const NAV_EVENT = 'app:navigate';

function toPositiveInt(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n > 0 ? n : null;
}

export function parseRoute(pathname: string): Route {
  const [bookId, chapter, verse] = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (bookId?.toLowerCase() === 'about') return { page: 'about', bookId: null, chapter: null, verse: null };
  // 本地审核模式：/review 或 /review/john/3（只在开发环境有这个页面）
  if (bookId?.toLowerCase() === 'review')
    return { page: 'review', bookId: chapter ? chapter.toLowerCase() : null, chapter: toPositiveInt(verse), verse: null };
  return {
    page: 'reader',
    bookId: bookId ? bookId.toLowerCase() : null,
    chapter: toPositiveInt(chapter),
    verse: toPositiveInt(verse),
  };
}

export function buildPath(bookId: string, chapter: number, verse?: number | null): string {
  return verse ? `/${bookId}/${chapter}/${verse}` : `/${bookId}/${chapter}`;
}

export function navigate(path: string, { replace = false } = {}) {
  if (path === window.location.pathname) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', path);
  window.dispatchEvent(new Event(NAV_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(NAV_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(NAV_EVENT, callback);
  };
}

const getPathname = () => window.location.pathname;

export function useRoute(): Route {
  const pathname = useSyncExternalStore(subscribe, getPathname);
  return parseRoute(pathname);
}
