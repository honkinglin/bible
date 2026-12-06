import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck, Check, ChevronDown, RotateCcw } from 'lucide-react';
import type { BookMeta, ThemeMode, UiLang } from '../types/bible';
import { buildPath, navigate } from '../lib/router';
import {
  PLANS,
  buildSchedule,
  chapterKey,
  describeDay,
  planProgress,
  setChapterRead,
  startPlan,
  stopPlan,
  usePlanState,
  type PlanChapter,
} from '../lib/readingPlan';

interface PlanPageProps {
  books: BookMeta[];
  uiLang: UiLang;
  theme: ThemeMode;
  backLabel: string | null;
  onBack: () => void;
}

export const PlanPage: React.FC<PlanPageProps> = ({ books, uiLang, theme, backLabel, onBack }) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const state = usePlanState();
  const progress = planProgress(state, books);
  const [showAll, setShowAll] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);

  useEffect(() => {
    document.title = isZh ? '读经计划 | 圣经微光' : 'Reading plans | Bible Insights';
    window.scrollTo({ top: 0 });
  }, [isZh]);

  const card = `rounded-2xl border p-5 sm:p-6 ${isDark ? 'bg-neutral-900/60 border-neutral-800' : 'bg-white/70 border-stone-200'}`;
  const primary = 'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sacred-600 hover:bg-sacred-700 text-white text-sm font-medium shadow-sm transition-colors';
  const secondary = `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
    isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 hover:bg-stone-100'
  }`;
  const name = (c: PlanChapter) => {
    const b = books.find((x) => x.id === c.bookId);
    return `${b ? (isZh ? b.nameZh : b.nameEn) : c.bookId} ${c.chapter}`;
  };
  const dateOf = (day: number) => {
    if (!state) return '';
    const [y, m, d] = state.start.split('-').map(Number);
    const date = new Date(y, m - 1, d + day);
    return isZh ? `${date.getMonth() + 1}月${date.getDate()}日` : date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm opacity-70 hover:opacity-100">
        <ArrowLeft className="w-4 h-4" />
        {backLabel ? (isZh ? `返回 ${backLabel}` : `Back to ${backLabel}`) : isZh ? '返回阅读' : 'Back to reading'}
      </button>

      <div>
        <h1 className="text-3xl font-serif font-bold flex items-center gap-2.5">
          <CalendarCheck className="w-7 h-7 text-sacred-600" />
          {isZh ? '读经计划' : 'Reading plans'}
        </h1>
        <p className="mt-2 text-sm opacity-70 leading-relaxed">
          {isZh
            ? '每天读一点，慢慢读完。漏了几天也没关系，打开这里就从没读完的地方接着读。进度只保存在这台设备上。'
            : 'Read a little every day. Missed a few days? Just pick up where you left off. Progress is saved on this device only.'}
        </p>
      </div>

      {!progress ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {PLANS.map((plan) => {
            const schedule = buildSchedule(plan, books);
            const total = schedule.reduce((n, d) => n + d.length, 0);
            return (
              <div key={plan.id} className={`${card} flex flex-col`}>
                <h2 className="font-serif font-bold text-lg">{isZh ? plan.nameZh : plan.nameEn}</h2>
                <p className="mt-1 text-sm opacity-70 leading-relaxed flex-1">{isZh ? plan.descZh : plan.descEn}</p>
                <p className="mt-3 text-xs opacity-60">
                  {isZh
                    ? `${plan.days} 天 · ${total} 章 · 第 1 天：${books.length ? describeDay(schedule[0], books, true) : ''}`
                    : `${plan.days} days · ${total} chapters · Day 1: ${books.length ? describeDay(schedule[0], books, false) : ''}`}
                </p>
                <button className={`${primary} mt-4 self-start`} onClick={() => startPlan(plan.id)} disabled={!books.length}>
                  {isZh ? '开始这个计划' : 'Start this plan'}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* 总进度 */}
          <section className={card}>
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <h2 className="font-serif font-bold text-lg">{isZh ? progress.plan.nameZh : progress.plan.nameEn}</h2>
              <span className="text-sm opacity-70">
                {progress.nextDay < 0
                  ? isZh
                    ? '已全部读完'
                    : 'Completed'
                  : isZh
                    ? `第 ${progress.nextDay + 1} 天 / 共 ${progress.plan.days} 天`
                    : `Day ${progress.nextDay + 1} of ${progress.plan.days}`}
              </span>
            </div>
            <div className={`mt-3 h-2 rounded-full overflow-hidden ${isDark ? 'bg-neutral-800' : 'bg-stone-200'}`}>
              <div className="h-full bg-sacred-600 transition-all" style={{ width: `${(progress.readChapters / progress.totalChapters) * 100}%` }} />
            </div>
            <p className="mt-2 text-xs opacity-60">
              {isZh
                ? `已读 ${progress.readChapters} / ${progress.totalChapters} 章 · ${paceText(progress.nextDay, progress.today, true)}`
                : `${progress.readChapters} of ${progress.totalChapters} chapters · ${paceText(progress.nextDay, progress.today, false)}`}
            </p>
          </section>

          {/* 接下来要读 */}
          {progress.nextDay >= 0 ? (
            <section className={card}>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-50">
                {isZh ? `接下来要读 · 第 ${progress.nextDay + 1} 天` : `Up next · Day ${progress.nextDay + 1}`}
              </p>
              <h3 className="mt-1 font-serif font-bold text-xl">{describeDay(progress.schedule[progress.nextDay], books, isZh)}</h3>
              <ul className="mt-4 space-y-1">
                {progress.schedule[progress.nextDay].map((c) => {
                  const done = progress.read.has(chapterKey(c));
                  return (
                    <li key={chapterKey(c)} className="flex items-center gap-3">
                      <CheckBox checked={done} onChange={(v) => setChapterRead(chapterKey(c), v)} label={name(c)} isDark={isDark} />
                      <a
                        href={buildPath(c.bookId, c.chapter)}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(buildPath(c.bookId, c.chapter));
                        }}
                        className={`flex-1 py-1.5 font-serif hover:text-sacred-700 ${done ? 'line-through opacity-50' : ''}`}
                      >
                        {name(c)}
                      </a>
                    </li>
                  );
                })}
              </ul>
              {(() => {
                const first = progress.schedule[progress.nextDay].find((c) => !progress.read.has(chapterKey(c)))!;
                return (
                  <button className={`${primary} mt-4`} onClick={() => navigate(buildPath(first.bookId, first.chapter))}>
                    {isZh ? `开始读 ${name(first)}` : `Read ${name(first)}`}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                );
              })()}
            </section>
          ) : (
            <section className={`${card} text-center`}>
              <p className="font-serif text-xl font-bold">{isZh ? '恭喜，这个计划读完了！' : 'You finished this plan!'}</p>
              <p className="mt-2 text-sm opacity-70">{isZh ? '可以换一个计划继续。' : 'Choose another plan to keep going.'}</p>
            </section>
          )}

          {/* 全部日程 */}
          <section className={card}>
            <h3 className="font-serif font-bold mb-3">{isZh ? '日程' : 'Schedule'}</h3>
            <ol className="space-y-0.5">
              {progress.schedule.map((day, d) => {
                const anchor = progress.nextDay < 0 ? progress.plan.days - 1 : progress.nextDay;
                if (!showAll && (d < anchor - 2 || d > anchor + 6)) return null;
                const readCount = day.filter((c) => progress.read.has(chapterKey(c))).length;
                const done = readCount === day.length;
                return (
                  <li
                    key={d}
                    className={`flex items-center gap-3 px-2 py-1.5 rounded-lg ${d === progress.nextDay ? (isDark ? 'bg-amber-900/20' : 'bg-amber-50') : ''}`}
                  >
                    <CheckBox
                      checked={done}
                      onChange={(v) => setChapterRead(day.map(chapterKey), v)}
                      label={isZh ? `第 ${d + 1} 天` : `Day ${d + 1}`}
                      isDark={isDark}
                    />
                    <span className="w-14 text-xs font-mono opacity-60 flex-shrink-0">{isZh ? `第${d + 1}天` : `Day ${d + 1}`}</span>
                    <button
                      className={`flex-1 text-left text-sm font-serif truncate hover:text-sacred-700 ${done ? 'opacity-50' : ''}`}
                      onClick={() => {
                        const target = day.find((c) => !progress.read.has(chapterKey(c))) ?? day[0];
                        navigate(buildPath(target.bookId, target.chapter));
                      }}
                    >
                      {describeDay(day, books, isZh)}
                    </button>
                    {!done && readCount > 0 && <span className="text-[11px] opacity-50">{`${readCount}/${day.length}`}</span>}
                    <span className="text-[11px] opacity-40 w-14 text-right flex-shrink-0">{dateOf(d)}</span>
                  </li>
                );
              })}
            </ol>
            {!showAll && (
              <button className="mt-2 inline-flex items-center gap-1 text-xs opacity-60 hover:opacity-100" onClick={() => setShowAll(true)}>
                <ChevronDown className="w-3.5 h-3.5" />
                {isZh ? `显示全部 ${progress.plan.days} 天` : `Show all ${progress.plan.days} days`}
              </button>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            {confirmStop ? (
              <>
                <span className="text-sm">{isZh ? '换计划会清空现在的进度，确定吗？' : 'Switching plans clears your progress. Continue?'}</span>
                <button
                  className={secondary}
                  onClick={() => {
                    stopPlan();
                    setConfirmStop(false);
                  }}
                >
                  {isZh ? '确定' : 'Yes'}
                </button>
                <button className="text-sm opacity-60 hover:opacity-100" onClick={() => setConfirmStop(false)}>
                  {isZh ? '取消' : 'Cancel'}
                </button>
              </>
            ) : (
              <button className={secondary} onClick={() => (progress.readChapters ? setConfirmStop(true) : stopPlan())}>
                <RotateCcw className="w-4 h-4" />
                {isZh ? '换一个计划' : 'Choose another plan'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

function paceText(nextDay: number, today: number, isZh: boolean): string {
  if (nextDay < 0) return isZh ? '全部完成' : 'all done';
  const behind = today - nextDay;
  if (behind > 0) return isZh ? `比日历落后 ${behind} 天，不着急，接着读就好` : `${behind} day${behind > 1 ? 's' : ''} behind; no rush, just keep going`;
  if (behind < 0) return isZh ? `超前 ${-behind} 天` : `${-behind} day${behind < -1 ? 's' : ''} ahead`;
  return isZh ? '正好跟上计划' : 'right on track';
}

export const CheckBox: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; isDark: boolean }> = ({
  checked,
  onChange,
  label,
  isDark,
}) => (
  <button
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`w-5 h-5 flex-shrink-0 rounded-md border flex items-center justify-center transition-colors ${
      checked ? 'bg-sacred-600 border-sacred-600 text-white' : isDark ? 'border-neutral-600 hover:border-neutral-400' : 'border-stone-300 hover:border-stone-500 bg-white'
    }`}
  >
    {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
  </button>
);
