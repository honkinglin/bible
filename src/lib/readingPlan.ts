/**
 * 读经计划：几个固定的计划，按书卷顺序把章节平均分到每一天。
 * 进度只保存在浏览器里（localStorage 的 readingPlan）。
 *
 * 不强求「哪天读哪段」：漏读的天数不会丢，打开计划永远从第一个没读完的那天接着读，
 * 同时告诉读者比日历上落后或超前了几天。
 */
import { useSyncExternalStore } from 'react';
import type { BookMeta } from '../types/bible';
import { readStored, writeStored } from './storage';

export interface PlanDef {
  id: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  days: number;
  /** 计划包含的书卷（按 books.json 的顺序） */
  includes: (book: BookMeta) => boolean;
}

const GOSPELS = new Set(['matthew', 'mark', 'luke', 'john']);

export const PLANS: PlanDef[] = [
  {
    id: 'bible-year',
    nameZh: '一年读完圣经',
    nameEn: 'The Bible in a year',
    descZh: '从创世记到启示录，每天三四章，一年读完全本。',
    descEn: 'Genesis to Revelation, three or four chapters a day.',
    days: 365,
    includes: () => true,
  },
  {
    id: 'nt-90',
    nameZh: '新约 90 天',
    nameEn: 'New Testament in 90 days',
    descZh: '从马太福音到启示录，每天约三章。',
    descEn: 'Matthew to Revelation, about three chapters a day.',
    days: 90,
    includes: (b) => b.testament === 'NT',
  },
  {
    id: 'gospels-30',
    nameZh: '四福音 30 天',
    nameEn: 'The Gospels in 30 days',
    descZh: '马太、马可、路加、约翰福音，一个月认识耶稣的生平和教导。',
    descEn: 'Matthew, Mark, Luke and John: the life and teaching of Jesus in a month.',
    days: 30,
    includes: (b) => GOSPELS.has(b.id),
  },
  {
    id: 'psalms-proverbs-60',
    nameZh: '诗篇与箴言 60 天',
    nameEn: 'Psalms & Proverbs in 60 days',
    descZh: '祷告与智慧之书，每天约三章。',
    descEn: 'The books of prayer and wisdom, about three chapters a day.',
    days: 60,
    includes: (b) => b.id === 'psalms' || b.id === 'proverbs',
  },
];

export interface PlanChapter {
  bookId: string;
  chapter: number;
}

export const chapterKey = (c: PlanChapter) => `${c.bookId}/${c.chapter}`;

/** 每天要读的章节：把全部章节平均分到每一天 */
export function buildSchedule(plan: PlanDef, books: BookMeta[]): PlanChapter[][] {
  const chapters: PlanChapter[] = [];
  for (const b of books) if (plan.includes(b)) for (let c = 1; c <= b.totalChapters; c++) chapters.push({ bookId: b.id, chapter: c });
  return Array.from({ length: plan.days }, (_, d) =>
    chapters.slice(Math.floor((d * chapters.length) / plan.days), Math.floor(((d + 1) * chapters.length) / plan.days)),
  );
}

/** 「创世记 1–3」「创世记 50；出埃及记 1–2」 */
export function describeDay(day: PlanChapter[], books: BookMeta[], isZh: boolean): string {
  const groups: { bookId: string; from: number; to: number }[] = [];
  for (const c of day) {
    const last = groups[groups.length - 1];
    if (last && last.bookId === c.bookId && last.to === c.chapter - 1) last.to = c.chapter;
    else groups.push({ bookId: c.bookId, from: c.chapter, to: c.chapter });
  }
  return groups
    .map((g) => {
      const b = books.find((x) => x.id === g.bookId);
      const name = b ? (isZh ? b.nameZh : b.nameEn) : g.bookId;
      return `${name} ${g.from === g.to ? g.from : `${g.from}–${g.to}`}`;
    })
    .join(isZh ? '；' : '; ');
}

// ---------- 进度 ----------

export interface PlanState {
  planId: string;
  /** 开始日期 YYYY-MM-DD（本地时间） */
  start: string;
  /** 已读的章节 "john/3" */
  read: string[];
}

const KEY = 'readingPlan';
const isPlanState = (v: unknown): v is PlanState | null =>
  v === null ||
  (typeof v === 'object' &&
    typeof (v as PlanState).planId === 'string' &&
    typeof (v as PlanState).start === 'string' &&
    Array.isArray((v as PlanState).read));

let state: PlanState | null = readStored<PlanState | null>(KEY, null, isPlanState);
const listeners = new Set<() => void>();

function setState(next: PlanState | null) {
  state = next;
  writeStored(KEY, next);
  listeners.forEach((l) => l());
}

export function usePlanState(): PlanState | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function startPlan(planId: string) {
  setState({ planId, start: localDate(), read: [] });
}

export function stopPlan() {
  setState(null);
}

export function setChapterRead(keys: string | string[], read: boolean) {
  if (!state) return;
  const set = new Set(state.read);
  for (const key of Array.isArray(keys) ? keys : [keys]) {
    if (read) set.add(key);
    else set.delete(key);
  }
  setState({ ...state, read: [...set] });
}

/** 从开始那天算起，今天是第几天（0 起算） */
export function calendarDay(start: string, today = localDate()): number {
  const [y1, m1, d1] = start.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export interface PlanProgress {
  plan: PlanDef;
  schedule: PlanChapter[][];
  read: Set<string>;
  /** 第一个还没读完的那天（0 起算）；全部读完时为 -1 */
  nextDay: number;
  /** 按日历今天应该读到第几天（0 起算，不超过最后一天） */
  today: number;
  readChapters: number;
  totalChapters: number;
}

export function planProgress(s: PlanState | null, books: BookMeta[]): PlanProgress | null {
  const plan = s && PLANS.find((p) => p.id === s.planId);
  if (!s || !plan || !books.length) return null;
  const schedule = buildSchedule(plan, books);
  const read = new Set(s.read);
  const nextDay = schedule.findIndex((day) => day.some((c) => !read.has(chapterKey(c))));
  const totalChapters = schedule.reduce((n, d) => n + d.length, 0);
  const readChapters = schedule.reduce((n, d) => n + d.filter((c) => read.has(chapterKey(c))).length, 0);
  return {
    plan,
    schedule,
    read,
    nextDay,
    today: Math.min(Math.max(calendarDay(s.start), 0), plan.days - 1),
    readChapters,
    totalChapters,
  };
}

/** 这一章在计划的哪一天（不在计划里返回 -1） */
export function dayOfChapter(p: PlanProgress, bookId: string, chapter: number): number {
  return p.schedule.findIndex((day) => day.some((c) => c.bookId === bookId && c.chapter === chapter));
}
