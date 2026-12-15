import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Columns2,
  Info,
  Search,
  Share2,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type { BookMeta, ThemeMode, TranslationMeta, UiLang, ViewMode } from '../types/bible';
import { verseText } from '../types/bible';
import { buildPath, navigate, PAGE_PATHS } from '../lib/router';
import { chapterKey, describeDay, planProgress, usePlanState } from '../lib/readingPlan';
import { dailyIndex } from '../lib/daily';
import { standaloneVerseText } from '../lib/verseText';
import { fetchDailyVerses, type DailyVerse } from '../services/bibleService';

const ShareDialog = React.lazy(() => import('./ShareDialog'));

interface HomePageProps {
  books: BookMeta[];
  translations: TranslationMeta[];
  /** 上次读到的位置；第一次来的读者没有 */
  lastPosition: { book: BookMeta; chapter: number } | null;
  viewMode: ViewMode;
  zhVersion: string;
  enVersion: string;
  uiLang: UiLang;
  theme: ThemeMode;
  onOpenSearch: () => void;
}

type Text = { zh: string; en: string };

/** 给第一次来的读者推荐的起点 */
const STARTING_POINTS: { bookId: string; chapter: number; why: Text }[] = [
  {
    bookId: 'john',
    chapter: 1,
    why: { zh: '认识耶稣最好的起点：他是谁，为什么来。', en: 'The best place to meet Jesus: who he is and why he came.' },
  },
  {
    bookId: 'mark',
    chapter: 1,
    why: { zh: '最短的福音书，节奏明快，一两个小时就能读完。', en: 'The shortest Gospel, fast-paced; read it in an hour or two.' },
  },
  {
    bookId: 'psalms',
    chapter: 23,
    why: { zh: '最为人熟知的一篇诗：「耶和华是我的牧者」。', en: 'The best-known psalm: “The LORD is my shepherd.”' },
  },
  {
    bookId: 'matthew',
    chapter: 5,
    why: { zh: '登山宝训，耶稣最有名的一篇讲道。', en: 'The Sermon on the Mount, Jesus’ best-known teaching.' },
  },
];

const FEATURES: { icon: React.FC<{ className?: string }>; title: Text; text: Text }[] = [
  {
    icon: Columns2,
    title: { zh: '中英对照', en: 'Side by side' },
    text: { zh: '和合本、当代译本与 BSB 英文逐节对照。', en: 'CUV, CCB and the Berean Standard Bible, verse by verse.' },
  },
  {
    icon: Sparkles,
    title: { zh: '逐章解经', en: 'Notes on every chapter' },
    text: {
      zh: '一分钟导读、读者常问的问题、关键经文和生活应用。',
      en: 'A one-minute overview, readers’ questions, key verses and takeaways.',
    },
  },
  {
    icon: Search,
    title: { zh: '全文搜索', en: 'Search everything' },
    text: { zh: '人名、地名、词句，中英文都能搜，经文和解经一起搜。', en: 'Names, places and phrases, in Chinese or English, across text and notes.' },
  },
  {
    icon: CalendarCheck,
    title: { zh: '读经计划', en: 'Reading plans' },
    text: { zh: '一年读完圣经、新约 90 天等计划，自动记录进度。', en: 'The Bible in a year, the New Testament in 90 days and more, with progress saved.' },
  },
  {
    icon: Share2,
    title: { zh: '分享成图片', en: 'Share as images' },
    text: { zh: '选几节经文生成带二维码的图片，方便发到微信。', en: 'Turn a few verses into an image with a QR code, ready for any chat app.' },
  },
  {
    icon: WifiOff,
    title: { zh: '离线阅读', en: 'Works offline' },
    text: { zh: '添加到手机主屏幕，没有网络也能读。', en: 'Add it to your home screen and read without a connection.' },
  },
];

/** 站内链接：保留真实的 href（可以新标签打开、搜索引擎能抓），点击时不整页刷新 */
const Link: React.FC<{ to: string; className?: string; children: React.ReactNode }> = ({ to, className, children }) => (
  <a
    href={to}
    className={className}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      navigate(to);
    }}
  >
    {children}
  </a>
);

export const HomePage: React.FC<HomePageProps> = ({
  books,
  translations,
  lastPosition,
  viewMode,
  zhVersion,
  enVersion,
  uiLang,
  theme,
  onOpenSearch,
}) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const t = (text: Text) => (isZh ? text.zh : text.en);
  const bookName = (b: BookMeta) => (isZh ? b.nameZh : b.nameEn);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  useEffect(() => {
    document.title = isZh ? '圣经微光 · 中英双语读经与解经' : 'Bible Insights · Bilingual Bible with study notes';
    window.scrollTo({ top: 0 });
  }, [isZh]);

  const card = `rounded-2xl border p-5 sm:p-6 ${isDark ? 'bg-neutral-900/60 border-neutral-800' : 'bg-white/70 border-stone-200'}`;
  const primaryBtn =
    'inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sacred-600 hover:bg-sacred-700 text-white text-sm font-medium shadow-sm transition-colors';
  const secondaryBtn = `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
    isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 bg-white/60 hover:bg-stone-50'
  }`;
  const eyebrow = 'text-xs uppercase tracking-widest text-sacred-600 font-bold';

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10 sm:space-y-14">
      {/* 标题 */}
      <header className="text-center max-w-2xl mx-auto">
        <h1 className="text-4xl sm:text-5xl font-serif font-bold tracking-tight">{isZh ? '圣经微光' : 'Bible Insights'}</h1>
        <p className="mt-4 text-base sm:text-lg leading-relaxed text-stone-700 font-serif">
          {isZh
            ? '中英对照读圣经。每一章都有通俗的解经，帮你读懂历史背景、难解的经文，和它对今天的意义。'
            : 'Read the Bible in Chinese and English side by side, with plain-language notes on every chapter: the background, the hard passages, and what it means today.'}
        </p>
        <button
          onClick={onOpenSearch}
          className={`mt-6 w-full max-w-md mx-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm text-left transition-colors ${
            isDark ? 'bg-neutral-900 border-neutral-700 hover:border-neutral-600' : 'bg-white border-stone-300 hover:border-sacred-600/40'
          }`}
        >
          <Search className="w-4 h-4 opacity-50 flex-shrink-0" />
          <span className="flex-1 opacity-60">{isZh ? '搜索经文和解经：人名、地名、词句…' : 'Search Scripture and notes…'}</span>
          <kbd className="hidden sm:inline text-[11px] px-1.5 py-0.5 rounded border border-stone-300 opacity-60 font-sans">/</kbd>
        </button>
      </header>

      {/* 继续阅读 / 从哪里开始，以及读经计划 */}
      {lastPosition ? (
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
          <ContinueCard lastPosition={lastPosition} isZh={isZh} card={card} primaryBtn={primaryBtn} eyebrow={eyebrow} bookName={bookName} />
          <PlanCard books={books} isZh={isZh} isDark={isDark} card={card} primaryBtn={primaryBtn} secondaryBtn={secondaryBtn} eyebrow={eyebrow} />
        </div>
      ) : (
        <section className={card}>
          <div className={eyebrow}>{isZh ? '从哪里开始？' : 'Where to start'}</div>
          <h2 className="mt-1 font-serif font-bold text-xl text-stone-900">
            {isZh ? '第一次读圣经，可以从这几章开始' : 'New to the Bible? Try one of these'}
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {STARTING_POINTS.map((p) => {
              const b = byId.get(p.bookId);
              if (!b) return null;
              return (
                <Link
                  key={p.bookId}
                  to={buildPath(p.bookId, p.chapter)}
                  className={`group block rounded-xl border p-4 transition-colors ${
                    isDark ? 'border-neutral-800 hover:bg-neutral-800/60' : 'border-stone-200 bg-white/60 hover:border-sacred-600/40 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-serif font-bold text-stone-900">
                    {isZh ? `${b.nameZh} ${p.chapter} 章` : `${b.nameEn} ${p.chapter}`}
                    <ArrowRight className="w-4 h-4 text-sacred-600 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600">{t(p.why)}</p>
                </Link>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-stone-600">
            {isZh ? '想从头读？' : 'Prefer to start at the beginning? '}
            <Link to={buildPath('genesis', 1)} className="text-sacred-700 hover:underline font-medium">
              {isZh ? '从创世记 1 章开始' : 'Begin with Genesis 1'}
            </Link>
            {isZh ? '，或者' : ', or '}
            <Link to={PAGE_PATHS.plan} className="text-sacred-700 hover:underline font-medium">
              {isZh ? '选一个读经计划' : 'pick a reading plan'}
            </Link>
            {isZh ? '。' : '.'}
          </p>
        </section>
      )}

      <DailyVerseCard
        books={books}
        translations={translations}
        viewMode={viewMode}
        zhVersion={zhVersion}
        enVersion={enVersion}
        uiLang={uiLang}
        theme={theme}
        card={card}
        secondaryBtn={secondaryBtn}
        eyebrow={eyebrow}
      />

      {/* 书卷目录 */}
      <section>
        <div className={eyebrow}>{isZh ? '书卷目录' : 'Books'}</div>
        <h2 className="mt-1 font-serif font-bold text-xl text-stone-900">{isZh ? '圣经 66 卷' : 'The 66 books'}</h2>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {(['OT', 'NT'] as const).map((testament) => (
            <div key={testament} className={card}>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                {testament === 'OT' ? (isZh ? '旧约' : 'Old Testament') : isZh ? '新约' : 'New Testament'}
                <span className="ml-2 text-xs font-sans font-normal text-stone-500">
                  {books.filter((b) => b.testament === testament).length} {isZh ? '卷' : 'books'}
                </span>
              </h3>
              <div className="mt-3 space-y-4">
                {groupByCategory(books.filter((b) => b.testament === testament)).map(([category, list]) => (
                  <div key={category.zh}>
                    <div className="text-xs font-medium text-stone-500 mb-1.5">{t(category)}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((b) => (
                        <Link
                          key={b.id}
                          to={buildPath(b.id, 1)}
                          className={`px-2.5 py-1 rounded-lg border text-sm font-serif transition-colors ${
                            isDark
                              ? 'border-neutral-800 bg-neutral-800/40 hover:bg-neutral-700'
                              : 'border-stone-200 bg-white/70 hover:border-sacred-600/40 hover:text-sacred-700'
                          }`}
                        >
                          {bookName(b)}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 功能介绍 */}
      <section>
        <div className={eyebrow}>{isZh ? '这里能做什么' : 'What you can do here'}</div>
        <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title.en} className="flex gap-3">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  isDark ? 'bg-neutral-800 text-amber-400' : 'bg-sacred-50 text-sacred-600 border border-sacred-100'
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div>
                <div className="font-medium text-stone-900">{t(title)}</div>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{t(text)}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-8 text-sm text-stone-600">
          <Link to={PAGE_PATHS.about} className="inline-flex items-center gap-1.5 text-sacred-700 hover:underline font-medium">
            <Info className="w-4 h-4" />
            {isZh ? '关于本站：解经怎么写、译本授权、如何反馈' : 'About: how the notes are written, translations, feedback'}
          </Link>
        </p>
      </section>
    </div>
  );
};

function groupByCategory(list: BookMeta[]): [Text, BookMeta[]][] {
  const groups = new Map<string, [Text, BookMeta[]]>();
  for (const b of list) {
    const g = groups.get(b.categoryZh) ?? [{ zh: b.categoryZh, en: b.categoryEn }, []];
    g[1].push(b);
    groups.set(b.categoryZh, g);
  }
  return [...groups.values()];
}

const ContinueCard: React.FC<{
  lastPosition: { book: BookMeta; chapter: number };
  isZh: boolean;
  card: string;
  primaryBtn: string;
  eyebrow: string;
  bookName: (b: BookMeta) => string;
}> = ({ lastPosition, isZh, card, primaryBtn, eyebrow, bookName }) => {
  const { book, chapter } = lastPosition;
  return (
    <section className={`${card} flex flex-col`}>
      <div className={eyebrow}>{isZh ? '继续阅读' : 'Continue reading'}</div>
      <h2 className="mt-1 font-serif font-bold text-2xl text-stone-900">
        {isZh ? `${book.nameZh} ${chapter} 章` : `${book.nameEn} ${chapter}`}
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        {isZh ? `上次读到这里，全卷共 ${book.totalChapters} 章。` : `Where you left off, chapter ${chapter} of ${book.totalChapters}.`}
      </p>
      <div className="mt-auto pt-5">
        <Link to={buildPath(book.id, chapter)} className={primaryBtn}>
          <BookOpen className="w-4 h-4" />
          {isZh ? `接着读${bookName(book)}` : `Continue ${bookName(book)}`}
        </Link>
      </div>
    </section>
  );
};

const PlanCard: React.FC<{
  books: BookMeta[];
  isZh: boolean;
  isDark: boolean;
  card: string;
  primaryBtn: string;
  secondaryBtn: string;
  eyebrow: string;
}> = ({ books, isZh, isDark, card, primaryBtn, secondaryBtn, eyebrow }) => {
  const progress = planProgress(usePlanState(), books);

  if (!progress) {
    return (
      <section className={`${card} flex flex-col`}>
        <div className={eyebrow}>{isZh ? '读经计划' : 'Reading plan'}</div>
        <h2 className="mt-1 font-serif font-bold text-xl text-stone-900">{isZh ? '每天读一点' : 'A little every day'}</h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          {isZh
            ? '一年读完圣经、新约 90 天、四福音 30 天……选一个计划，每天告诉你读哪几章。'
            : 'The Bible in a year, the New Testament in 90 days, the Gospels in 30 days: pick a plan and we’ll show you what to read each day.'}
        </p>
        <div className="mt-auto pt-5">
          <Link to={PAGE_PATHS.plan} className={secondaryBtn}>
            <CalendarCheck className="w-4 h-4" />
            {isZh ? '选一个计划' : 'Choose a plan'}
          </Link>
        </div>
      </section>
    );
  }

  const { plan, schedule, read, nextDay, readChapters, totalChapters } = progress;
  const done = nextDay < 0;
  const next = done ? null : schedule[nextDay].find((c) => !read.has(chapterKey(c)))!;
  const percent = Math.round((readChapters / totalChapters) * 100);
  const started = !done && schedule[nextDay].some((c) => read.has(chapterKey(c)));

  return (
    <section className={`${card} flex flex-col`}>
      <div className={eyebrow}>{isZh ? plan.nameZh : plan.nameEn}</div>
      <h2 className="mt-1 font-serif font-bold text-xl text-stone-900">
        {done ? (isZh ? '全部读完了！' : 'All done!') : isZh ? `第 ${nextDay + 1} 天` : `Day ${nextDay + 1}`}
      </h2>
      {!done && <p className="mt-1 font-serif text-sm text-stone-700">{describeDay(schedule[nextDay], books, isZh)}</p>}
      <div className={`mt-3 h-2 rounded-full overflow-hidden ${isDark ? 'bg-neutral-700' : 'bg-stone-200'}`} role="img" aria-label={`${percent}%`}>
        <div className="h-full bg-amber-500" style={{ width: `${Math.max(readChapters ? 1 : 0, percent)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-stone-500">
        {isZh ? `已读 ${readChapters} / ${totalChapters} 章` : `${readChapters} of ${totalChapters} chapters read`}
      </p>
      <div className="mt-auto pt-5 flex flex-wrap gap-2">
        {next && (
          <Link to={buildPath(next.bookId, next.chapter)} className={primaryBtn}>
            <CalendarCheck className="w-4 h-4" />
            {started ? (isZh ? '继续今天的阅读' : 'Continue today’s reading') : isZh ? '开始今天的阅读' : 'Start today’s reading'}
          </Link>
        )}
        <Link to={PAGE_PATHS.plan} className={secondaryBtn}>
          {isZh ? '查看计划' : 'View plan'}
        </Link>
      </div>
    </section>
  );
};

const DailyVerseCard: React.FC<{
  books: BookMeta[];
  translations: TranslationMeta[];
  viewMode: ViewMode;
  zhVersion: string;
  enVersion: string;
  uiLang: UiLang;
  theme: ThemeMode;
  card: string;
  secondaryBtn: string;
  eyebrow: string;
}> = ({ books, translations, viewMode, zhVersion, enVersion, uiLang, theme, card, secondaryBtn, eyebrow }) => {
  const isZh = uiLang === 'zh';
  const [entry, setEntry] = useState<DailyVerse | null>(null);
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchDailyVerses()
      .then((list) => !cancelled && setEntry(list[dailyIndex(list.length)] ?? null))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) return null;
  const book = entry && books.find((b) => b.id === entry.bookId);

  const join = (id: string, lang: 'zh' | 'en') =>
    entry ? standaloneVerseText(entry.verses.map((v) => verseText(v, id)).join(lang === 'zh' ? '' : ' '), lang) : '';
  const first = entry?.verses[0]?.verse ?? 1;
  const last = entry?.verses[entry.verses.length - 1]?.verse ?? first;
  const ref = entry ? `${entry.chapter}:${first}${last > first ? `–${last}` : ''}` : '';
  const zh = viewMode !== 'en' ? join(zhVersion, 'zh') || join('zh_cuv', 'zh') : '';
  const en = viewMode !== 'zh' ? join(enVersion, 'en') || join('en_bsb', 'en') : '';

  return (
    <section className={`${card} relative overflow-hidden`}>
      <div className={eyebrow}>{isZh ? '今日经文' : 'Verse of the day'}</div>
      {!entry || !book ? (
        <div className="mt-4 space-y-3 animate-pulse" aria-hidden>
          <div className={`h-6 rounded ${theme === 'dark' ? 'bg-neutral-800' : 'bg-stone-200/70'} w-4/5`} />
          <div className={`h-6 rounded ${theme === 'dark' ? 'bg-neutral-800' : 'bg-stone-200/70'} w-3/5`} />
        </div>
      ) : (
        <>
          <blockquote className="mt-4 space-y-3">
            {zh && <p className="font-serif text-xl sm:text-2xl leading-relaxed text-stone-900">{zh}</p>}
            {en && (
              <p className={`font-serif leading-relaxed text-stone-700 ${zh ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl text-stone-900'}`}>{en}</p>
            )}
          </blockquote>
          <div className="mt-4 text-sm font-medium text-sacred-700">
            —— {isZh ? `${book.nameZh} ${ref}` : `${book.nameEn} ${ref}`}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to={buildPath(book.id, entry.chapter, first)} className={secondaryBtn}>
              <BookOpen className="w-4 h-4" />
              {isZh ? '读这一章' : 'Read the chapter'}
            </Link>
            <button onClick={() => setSharing(true)} className={secondaryBtn}>
              <Share2 className="w-4 h-4" />
              {isZh ? '分享成图片' : 'Share as image'}
            </button>
          </div>
          {sharing && (
            <Suspense fallback={null}>
              <ShareDialog
                book={book}
                chapterData={{ chapter: entry.chapter, verses: entry.verses }}
                startVerse={first}
                endVerse={last}
                translations={translations}
                zhVersion={zhVersion}
                enVersion={enVersion}
                viewMode={viewMode}
                hasCommentary
                uiLang={uiLang}
                theme={theme}
                onClose={() => setSharing(false)}
              />
            </Suspense>
          )}
        </>
      )}
    </section>
  );
};
