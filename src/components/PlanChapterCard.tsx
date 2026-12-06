import React from 'react';
import { ArrowRight, CalendarCheck, Check } from 'lucide-react';
import type { BookMeta, ThemeMode, UiLang } from '../types/bible';
import { buildPath, navigate, PAGE_PATHS } from '../lib/router';
import { chapterKey, dayOfChapter, describeDay, planProgress, setChapterRead, usePlanState } from '../lib/readingPlan';

interface Props {
  books: BookMeta[];
  bookId: string;
  chapter: number;
  uiLang: UiLang;
  theme: ThemeMode;
}

/** 章末卡片：这一章在读经计划里时，可以标记已读并接着读下一章 */
export const PlanChapterCard: React.FC<Props> = ({ books, bookId, chapter, uiLang, theme }) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const progress = planProgress(usePlanState(), books);
  if (!progress) return null;
  const day = dayOfChapter(progress, bookId, chapter);
  if (day < 0) return null;

  const key = `${bookId}/${chapter}`;
  const isRead = progress.read.has(key);
  const chapters = progress.schedule[day];
  const nextInDay = chapters.find((c) => !progress.read.has(chapterKey(c)) && chapterKey(c) !== key);
  const dayDone = isRead && !nextInDay;
  const label = (c: { bookId: string; chapter: number }) => {
    const b = books.find((x) => x.id === c.bookId);
    return `${b ? (isZh ? b.nameZh : b.nameEn) : c.bookId} ${c.chapter}`;
  };

  return (
    <div
      className={`mt-12 rounded-2xl border p-4 sm:p-5 ${
        isDark ? 'bg-amber-900/10 border-amber-800/40' : 'bg-amber-50/60 border-amber-200/80'
      }`}
    >
      <a
        href={PAGE_PATHS.plan}
        onClick={(e) => {
          e.preventDefault();
          navigate(PAGE_PATHS.plan);
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-sacred-700 hover:underline"
      >
        <CalendarCheck className="w-3.5 h-3.5" />
        {isZh ? `${progress.plan.nameZh} · 第 ${day + 1} 天` : `${progress.plan.nameEn} · Day ${day + 1}`}
      </a>
      <p className="mt-1 font-serif text-sm opacity-80">{describeDay(chapters, books, isZh)}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setChapterRead(key, !isRead)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
            isRead
              ? isDark
                ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-800'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-sacred-600 hover:bg-sacred-700 text-white shadow-sm'
          }`}
          aria-pressed={isRead}
        >
          <Check className="w-4 h-4" />
          {isRead ? (isZh ? '本章已读' : 'Read') : isZh ? '读完了，标记已读' : 'Mark as read'}
        </button>

        {isRead && nextInDay && (
          <button
            onClick={() => navigate(buildPath(nextInDay.bookId, nextInDay.chapter))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors ${
              isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 bg-white hover:bg-stone-50'
            }`}
          >
            {isZh ? `下一章：${label(nextInDay)}` : `Next: ${label(nextInDay)}`}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {dayDone && (
          <span className="text-sm opacity-75">
            {isZh ? `第 ${day + 1} 天读完了，愿神的话语与你同在。` : `Day ${day + 1} complete.`}
          </span>
        )}
      </div>
    </div>
  );
};
