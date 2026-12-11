// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import booksJson from '../../public/data/books.json';
import type { BookMeta } from '../types/bible';
import {
  PLANS,
  buildSchedule,
  calendarDay,
  chapterKey,
  dayOfChapter,
  describeDay,
  localDate,
  planProgress,
  type PlanState,
} from './readingPlan';

const books = booksJson as BookMeta[];
const plan = (id: string) => PLANS.find((p) => p.id === id)!;
const chaptersIn = (ids: string[]) => books.filter((b) => ids.includes(b.id)).reduce((n, b) => n + b.totalChapters, 0);

describe('buildSchedule', () => {
  it.each(PLANS.map((p) => [p.id, p] as const))('%s covers every chapter once, in order', (_, p) => {
    const schedule = buildSchedule(p, books);
    expect(schedule).toHaveLength(p.days);
    const flat = schedule.flat();
    const expected = books.filter(p.includes).flatMap((b) => Array.from({ length: b.totalChapters }, (_, i) => `${b.id}/${i + 1}`));
    expect(flat.map(chapterKey)).toEqual(expected);
  });

  it.each(PLANS.map((p) => [p.id, p] as const))('%s spreads chapters evenly (sizes differ by at most one)', (_, p) => {
    const sizes = buildSchedule(p, books).map((d) => d.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(Math.min(...sizes)).toBeGreaterThan(0);
  });

  it('has the expected totals', () => {
    expect(buildSchedule(plan('bible-year'), books).flat()).toHaveLength(1189);
    expect(buildSchedule(plan('nt-90'), books).flat()).toHaveLength(260);
    expect(buildSchedule(plan('gospels-30'), books).flat()).toHaveLength(chaptersIn(['matthew', 'mark', 'luke', 'john']));
    expect(buildSchedule(plan('psalms-proverbs-60'), books).flat()).toHaveLength(181);
  });
});

describe('describeDay', () => {
  it('collapses consecutive chapters into ranges', () => {
    const day = [1, 2, 3].map((chapter) => ({ bookId: 'genesis', chapter }));
    expect(describeDay(day, books, true)).toBe('创世记 1–3');
    expect(describeDay(day, books, false)).toBe('Genesis 1–3');
  });

  it('separates books and single chapters', () => {
    const day = [
      { bookId: 'genesis', chapter: 50 },
      { bookId: 'exodus', chapter: 1 },
      { bookId: 'exodus', chapter: 2 },
    ];
    expect(describeDay(day, books, true)).toBe('创世记 50；出埃及记 1–2');
    expect(describeDay(day, books, false)).toBe('Genesis 50; Exodus 1–2');
  });

  it('does not merge chapters that are not consecutive', () => {
    const day = [
      { bookId: 'john', chapter: 1 },
      { bookId: 'john', chapter: 3 },
    ];
    expect(describeDay(day, books, false)).toBe('John 1; John 3');
  });

  it('falls back to the id for an unknown book', () => {
    expect(describeDay([{ bookId: 'nope', chapter: 1 }], books, true)).toBe('nope 1');
  });
});

describe('calendarDay', () => {
  it('counts whole days between local dates', () => {
    expect(calendarDay('2026-01-01', '2026-01-01')).toBe(0);
    expect(calendarDay('2026-01-31', '2026-02-01')).toBe(1);
    expect(calendarDay('2026-12-31', '2027-01-01')).toBe(1);
    expect(calendarDay('2028-02-28', '2028-03-01')).toBe(2); // leap year
    expect(calendarDay('2026-03-07', '2026-03-09')).toBe(2); // across a DST change
    expect(calendarDay('2026-01-10', '2026-01-05')).toBe(-5);
  });

  it('formats local dates with zero padding', () => {
    expect(localDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('planProgress', () => {
  const state = (read: string[], start = localDate()): PlanState => ({ planId: 'gospels-30', start, read });

  it('returns null without a plan, an unknown plan, or no books', () => {
    expect(planProgress(null, books)).toBeNull();
    expect(planProgress({ planId: 'nope', start: localDate(), read: [] }, books)).toBeNull();
    expect(planProgress(state([]), [])).toBeNull();
  });

  it('starts at day 0 with nothing read', () => {
    const p = planProgress(state([]), books)!;
    expect(p.nextDay).toBe(0);
    expect(p.today).toBe(0);
    expect(p.readChapters).toBe(0);
    expect(p.totalChapters).toBe(chaptersIn(['matthew', 'mark', 'luke', 'john']));
  });

  it('moves to the first day that is not fully read', () => {
    const schedule = buildSchedule(plan('gospels-30'), books);
    const firstDay = schedule[0].map(chapterKey);
    const partOfSecond = schedule[1].slice(0, 1).map(chapterKey);
    const p = planProgress(state([...firstDay, ...partOfSecond]), books)!;
    expect(p.nextDay).toBe(1);
    expect(p.readChapters).toBe(firstDay.length + 1);
  });

  it('leaves a gap where a day was skipped', () => {
    const schedule = buildSchedule(plan('gospels-30'), books);
    const p = planProgress(state(schedule[1].map(chapterKey)), books)!;
    expect(p.nextDay).toBe(0);
  });

  it('reports -1 when every day is read and ignores chapters outside the plan', () => {
    const all = buildSchedule(plan('gospels-30'), books).flat().map(chapterKey);
    const p = planProgress(state([...all, 'genesis/1']), books)!;
    expect(p.nextDay).toBe(-1);
    expect(p.readChapters).toBe(p.totalChapters);
  });

  it('clamps today to the plan length', () => {
    expect(planProgress(state([], '2000-01-01'), books)!.today).toBe(29);
    expect(planProgress(state([], '2999-01-01'), books)!.today).toBe(0);
  });

  it('finds the day a chapter belongs to', () => {
    const p = planProgress(state([]), books)!;
    expect(dayOfChapter(p, 'matthew', 1)).toBe(0);
    expect(dayOfChapter(p, 'john', 21)).toBe(29);
    expect(dayOfChapter(p, 'genesis', 1)).toBe(-1);
  });
});

describe('saved progress', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.resetModules();
  });

  it('starts, marks chapters and persists to localStorage', async () => {
    const m = await import('./readingPlan');
    m.startPlan('nt-90');
    m.setChapterRead(['matthew/1', 'matthew/2'], true);
    m.setChapterRead('matthew/1', false);
    const saved = JSON.parse(window.localStorage.getItem('bible-insights:readingPlan')!);
    expect(saved).toEqual({ planId: 'nt-90', start: m.localDate(), read: ['matthew/2'] });

    vi.resetModules();
    const reloaded = await import('./readingPlan');
    reloaded.setChapterRead('matthew/3', true);
    expect(JSON.parse(window.localStorage.getItem('bible-insights:readingPlan')!).read).toEqual(['matthew/2', 'matthew/3']);
  });

  it('ignores marks when no plan is running and clears on stop', async () => {
    const m = await import('./readingPlan');
    m.setChapterRead('john/1', true);
    expect(window.localStorage.getItem('bible-insights:readingPlan')).toBeNull();
    m.startPlan('gospels-30');
    m.stopPlan();
    expect(window.localStorage.getItem('bible-insights:readingPlan')).toBe('null');
  });

  it('discards corrupt saved state', async () => {
    window.localStorage.setItem('bible-insights:readingPlan', JSON.stringify({ planId: 1 }));
    const m = await import('./readingPlan');
    m.setChapterRead('john/1', true);
    expect(window.localStorage.getItem('bible-insights:readingPlan')).toBe(JSON.stringify({ planId: 1 }));
  });
});
