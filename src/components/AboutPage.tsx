import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpenCheck, Code, ExternalLink, MessageSquareWarning } from 'lucide-react';
import { BookMeta, ThemeMode, TranslationMeta, UiLang } from '../types/bible';
import { CommentaryStatus } from '../types/commentary';
import { ABOUT_INTRO, ABOUT_SECTIONS, AboutSection, SOURCE_URL } from '../content/about';
import { fetchCommentaryIndex } from '../services/bibleService';
import { feedbackUrl } from '../lib/feedback';
import { TranslationCredits } from './TranslationCredits';

interface AboutPageProps {
  books: BookMeta[];
  translations: TranslationMeta[];
  uiLang: UiLang;
  theme: ThemeMode;
  /** 返回阅读时显示的位置，如「创世记 1」 */
  backLabel: string | null;
  onBack: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ books, translations, uiLang, theme, backLabel, onBack }) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const t = (text: { zh: string; en: string }) => (isZh ? text.zh : text.en);

  useEffect(() => {
    document.title = isZh ? '关于本站 | 圣经微光' : 'About | Bible Insights';
    window.scrollTo({ top: 0 });
  }, [isZh]);

  const card = `rounded-2xl border p-5 sm:p-6 ${isDark ? 'bg-neutral-900/60 border-neutral-800' : 'bg-white/70 border-stone-200'}`;

  const renderExtra = (section: AboutSection) => {
    switch (section.kind) {
      case 'progress':
        return <CommentaryProgress books={books} isZh={isZh} isDark={isDark} />;
      case 'translations':
        return (
          <div className="text-xs leading-relaxed text-stone-600">
            <TranslationCredits translations={translations} isZh={isZh} />
          </div>
        );
      case 'feedback':
        return (
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={feedbackUrl(null, uiLang)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sacred-600 hover:bg-sacred-700 text-white text-sm font-medium shadow-sm transition-colors"
            >
              <MessageSquareWarning className="w-4 h-4" />
              {isZh ? '反馈问题' : 'Report an issue'}
              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            </a>
            <a
              href={SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors ${
                isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 hover:bg-stone-100'
              }`}
            >
              <Code className="w-4 h-4" />
              {isZh ? '查看源代码' : 'Source code'}
            </a>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <article className="w-full max-w-3xl mx-auto px-4 sm:px-8 py-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-sacred-700 hover:underline mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        {backLabel ? (isZh ? `返回阅读 ${backLabel}` : `Back to ${backLabel}`) : isZh ? '返回阅读' : 'Back to reading'}
      </button>

      <header className="mb-10">
        <div className="text-xs uppercase tracking-widest text-sacred-600 font-bold mb-2">
          {isZh ? '关于本站' : 'About'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight mb-4">
          {isZh ? '圣经微光' : 'Bible Insights'}
        </h1>
        <p className="text-base sm:text-lg leading-relaxed text-stone-700 font-serif">{t(ABOUT_INTRO)}</p>
      </header>

      <div className="space-y-5">
        {ABOUT_SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className={card}>
            <h2 className="font-serif font-bold text-lg mb-3 text-stone-900">{t(section.title)}</h2>
            <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-stone-700">
              {section.paragraphs?.map((p, i) => <p key={i}>{t(p)}</p>)}
              {section.bullets && (
                <ul className="space-y-2 pl-1">
                  {section.bullets.map((b, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-sacred-600 flex-shrink-0" />
                      <span>{t(b)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {renderExtra(section)}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
};

const CommentaryProgress: React.FC<{ books: BookMeta[]; isZh: boolean; isDark: boolean }> = ({ books, isZh, isDark }) => {
  const [index, setIndex] = useState<Record<string, CommentaryStatus> | null>(null);
  useEffect(() => {
    fetchCommentaryIndex().then(setIndex);
  }, []);
  if (!index || !books.length) return null;

  const total = books.reduce((n, b) => n + b.totalChapters, 0);
  const written = Object.keys(index).length;
  const reviewed = Object.values(index).filter((s) => s === 'reviewed').length;
  const pct = (n: number) => `${Math.max(n > 0 ? 0.5 : 0, (n / total) * 100)}%`;

  return (
    <div className={`mt-2 p-4 rounded-xl border ${isDark ? 'border-neutral-700 bg-neutral-800/40' : 'border-stone-200 bg-stone-50'}`}>
      <div className="flex items-center gap-2 text-sm font-medium mb-3 text-stone-800">
        <BookOpenCheck className="w-4 h-4 text-sacred-600" />
        {isZh ? '目前进度' : 'Progress so far'}
      </div>
      <div
        className={`h-2.5 rounded-full overflow-hidden flex ${isDark ? 'bg-neutral-700' : 'bg-stone-200'}`}
        role="img"
        aria-label={isZh ? `已审核 ${reviewed} 章，草稿 ${written - reviewed} 章，共 ${total} 章` : `${reviewed} reviewed, ${written - reviewed} drafts, of ${total} chapters`}
      >
        <div className="bg-emerald-500 h-full" style={{ width: pct(reviewed) }} />
        <div className="bg-amber-400 h-full" style={{ width: pct(written - reviewed) }} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2.5 text-xs text-stone-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {isZh ? `已审核 ${reviewed} 章` : `${reviewed} reviewed`}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          {isZh ? `AI 草稿 ${written - reviewed} 章` : `${written - reviewed} AI drafts`}
        </span>
        <span>{isZh ? `全本共 ${total} 章` : `${total} chapters in all`}</span>
      </div>
    </div>
  );
};
