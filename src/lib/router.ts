import { useSyncExternalStore } from 'react';

/**
 * 极简路由：URL 形如 /john/3 或 /john/3/16（第 16 节）。
 * 不引入 react-router，够用且零依赖。
 */
export interface Route {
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
  return {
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
