// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPath, navigate, parseRoute } from './router';

describe('parseRoute', () => {
  it('reads book, chapter and verse', () => {
    expect(parseRoute('/john/3/16')).toEqual({ page: 'reader', bookId: 'john', chapter: 3, verse: 16 });
    expect(parseRoute('/john/3')).toEqual({ page: 'reader', bookId: 'john', chapter: 3, verse: null });
    expect(parseRoute('/john')).toEqual({ page: 'reader', bookId: 'john', chapter: null, verse: null });
  });

  it('treats the root as the home page', () => {
    expect(parseRoute('/')).toEqual({ page: 'home', bookId: null, chapter: null, verse: null });
    expect(parseRoute('')).toMatchObject({ page: 'home' });
    expect(parseRoute('//')).toMatchObject({ page: 'home' });
  });

  it('recognises standalone pages in any case', () => {
    expect(parseRoute('/about').page).toBe('about');
    expect(parseRoute('/Plan/').page).toBe('plan');
    expect(parseRoute('/bookmarks').page).toBe('bookmarks');
  });

  it('lower-cases the book id and ignores trailing slashes', () => {
    expect(parseRoute('/John/3/').bookId).toBe('john');
  });

  it('rejects chapter and verse numbers that are not positive integers', () => {
    expect(parseRoute('/john/0/1')).toMatchObject({ chapter: null, verse: 1 });
    expect(parseRoute('/john/-1')).toMatchObject({ chapter: null });
    expect(parseRoute('/john/3a/2.5')).toMatchObject({ chapter: null, verse: null });
  });

  it('decodes percent-encoded segments', () => {
    expect(parseRoute('/1%20john/1').bookId).toBe('1 john');
  });
});

describe('buildPath', () => {
  it('omits the verse when there is none', () => {
    expect(buildPath('john', 3)).toBe('/john/3');
    expect(buildPath('john', 3, null)).toBe('/john/3');
    expect(buildPath('john', 3, 16)).toBe('/john/3/16');
  });

  it('round-trips through parseRoute', () => {
    expect(parseRoute(buildPath('psalms', 119, 105))).toMatchObject({ bookId: 'psalms', chapter: 119, verse: 105 });
  });
});

describe('navigate', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('pushes a history entry and notifies listeners', () => {
    const listener = vi.fn();
    window.addEventListener('app:navigate', listener);
    const before = window.history.length;
    navigate('/john/3');
    expect(window.location.pathname).toBe('/john/3');
    expect(window.history.length).toBe(before + 1);
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener('app:navigate', listener);
  });

  it('replaces the entry when asked', () => {
    navigate('/john/3');
    const before = window.history.length;
    navigate('/john/4', { replace: true });
    expect(window.location.pathname).toBe('/john/4');
    expect(window.history.length).toBe(before);
  });

  it('does nothing when already on that path', () => {
    navigate('/john/3');
    const listener = vi.fn();
    window.addEventListener('app:navigate', listener);
    navigate('/john/3');
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener('app:navigate', listener);
  });
});
