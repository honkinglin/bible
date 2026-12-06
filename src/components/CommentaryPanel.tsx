import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  HelpCircle, 
  Clock, 
  ChevronDown, 
  ChevronUp, 
  HeartHandshake, 
  BookMarked,
  Lightbulb,
  Compass,
  ShieldCheck,
  Bot,
  Info,
  BookText,
  Flag,
} from 'lucide-react';
import { ChapterCommentary } from '../types/commentary';
import { ThemeMode } from '../types/bible';
import { PAGE_PATHS, navigate } from '../lib/router';
import { feedbackUrl } from '../lib/feedback';

interface CommentaryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  commentary: ChapterCommentary | null;
  bookNameZh: string;
  bookNameEn: string;
  chapter: number;
  uiLang: 'zh' | 'en';
  theme: ThemeMode;
  onJumpToVerse: (verseNum: number) => void;
  onGoToSampleChapter?: (bookId: string, ch: number) => void;
}

export const CommentaryPanel: React.FC<CommentaryPanelProps> = ({
  isOpen,
  onClose,
  commentary,
  bookNameZh,
  bookNameEn,
  chapter,
  uiLang,
  theme,
  onJumpToVerse,
  onGoToSampleChapter,
}) => {
  const isZh = uiLang === 'zh';
  const [expandedQA, setExpandedQA] = useState<Record<string, boolean>>({ q1: true, jq1: true });

  const toggleQA = (id: string) => {
    setExpandedQA(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (!isOpen) return null;

  /** 每段内容旁边的「有问题？」链接：打开预填好章节、位置和原文的 GitHub Issue */
  const report = (section: string, quote?: string) =>
    commentary ? (
      <ReportLink
        isZh={isZh}
        href={feedbackUrl(
          { bookId: commentary.bookId, bookName: isZh ? bookNameZh : bookNameEn, chapter, status: commentary.status, section, quote },
          uiLang,
        )}
      />
    ) : null;

  return (
    // 手机/平板：底部弹层 + 遮罩；桌面 (lg)：右侧固定栏（外层 display: contents 不影响布局）
    <div className="fixed inset-0 z-40 lg:contents">
    <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] lg:hidden" onClick={onClose} />
    <aside className={`absolute inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl lg:rounded-none lg:relative lg:inset-auto lg:max-h-none w-full lg:w-[460px] flex-shrink-0 lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 lg:border-l overflow-y-auto overscroll-contain transition-all z-20 shadow-2xl lg:shadow-lg ${
      theme === 'dark' 
        ? 'bg-neutral-900 border-neutral-800 text-stone-200' 
        : theme === 'parchment'
        ? 'bg-[#f5efe6] border-[#e6dcce] text-stone-800'
        : 'bg-[#fcfbfa] border-stone-200 text-stone-800'
    }`}>
      {/* 手机端拖拽把手（视觉提示） */}
      <div className="lg:hidden pt-2 flex justify-center">
        <span className="w-10 h-1 rounded-full bg-stone-400/40" />
      </div>
      {/* Top Bar */}
      <div className="p-4 border-b border-stone-200/50 sticky top-0 backdrop-blur-md bg-inherit z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-700">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-sm">
              {isZh ? '灵感解经与自问自答' : 'Insights & Curious Q&A'}
            </h3>
            <p className="text-[11px] opacity-60">
              {isZh ? bookNameZh : bookNameEn} · {isZh ? `第 ${chapter} 章` : `Ch. ${chapter}`}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-full hover:bg-stone-200/50 transition-colors"
        >
          <X className="w-5 h-5 opacity-60" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-5 space-y-6">
        {commentary ? (
          <>
            <StatusBadge commentary={commentary} isZh={isZh} theme={theme} />

            {/* Header Card: Chapter Title & Fun Overview */}
            <div className={`p-4 rounded-2xl border transition-all ${
              theme === 'dark' 
                ? 'bg-neutral-800/50 border-neutral-700/60' 
                : 'bg-white border-amber-200/60 shadow-xs'
            }`}>
              <div className="flex items-center justify-between text-xs text-amber-800/80 mb-2">
                <span className="font-medium flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-amber-600" />
                  {isZh ? '本章一分钟趣读' : '1-Min Quick Tour'}
                </span>
                {commentary.readingTime && (
                  <span className="flex items-center gap-1 opacity-60">
                    <Clock className="w-3 h-3" />
                    {commentary.readingTime}
                  </span>
                )}
              </div>

              <h4 className="font-serif font-bold text-base text-stone-900 mb-1.5">
                {isZh ? commentary.title.zh : commentary.title.en}
              </h4>
              <p className="text-xs leading-relaxed text-stone-600 text-justify">
                {isZh ? commentary.funOverview.zh : commentary.funOverview.en}
              </p>
              <div className="flex justify-end mt-1.5">{report(isZh ? '一分钟导读' : 'Overview', isZh ? commentary.funOverview.zh : commentary.funOverview.en)}</div>
            </div>

            {/* Section 1: Q&A 自问自答 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-sacred-600" />
                <h4 className="font-serif font-bold text-sm tracking-wide text-stone-900">
                  {isZh ? '🤔 读者心中的快问快答' : '🤔 Burning Questions & Answers'}
                </h4>
              </div>

              <div className="space-y-2.5">
                {commentary.qaList.map((qa) => {
                  const isOpen = !!expandedQA[qa.id];
                  return (
                    <div
                      key={qa.id}
                      className={`rounded-xl border transition-all overflow-hidden ${
                        isOpen 
                          ? 'border-amber-300/80 bg-amber-50/30' 
                          : theme === 'dark' 
                          ? 'border-neutral-800 bg-neutral-800/30 hover:border-neutral-700' 
                          : 'border-stone-200/80 bg-white hover:border-stone-300'
                      }`}
                    >
                      <button
                        onClick={() => toggleQA(qa.id)}
                        className="w-full p-3.5 text-left flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          {qa.tag && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sacred-100 text-sacred-700 font-medium">
                              {isZh ? qa.tag.zh : qa.tag.en}
                            </span>
                          )}
                          <div className="font-serif font-semibold text-xs leading-snug text-stone-800">
                            {isZh ? qa.question.zh : qa.question.en}
                          </div>
                        </div>
                        <div className="mt-1 text-stone-400">
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-3.5 pb-3.5 pt-1 text-xs leading-relaxed text-stone-700 border-t border-amber-200/40 space-y-2">
                          <p>{isZh ? qa.answer.zh : qa.answer.en}</p>
                          <div className="flex items-center justify-between gap-2">
                          {qa.relatedVerses && qa.relatedVerses.length > 0 ? (
                            <div className="flex items-center gap-1.5 pt-1 text-[11px] text-amber-800">
                              <span className="opacity-70">{isZh ? '关联经文:' : 'Related:'}</span>
                              <div className="flex gap-1">
                                {qa.relatedVerses.map(v => (
                                  <button
                                    key={v}
                                    onClick={() => onJumpToVerse(v)}
                                    className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 font-mono font-bold text-[10px]"
                                  >
                                    v{v}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : <span />}
                          {report(
                            `${isZh ? '读者问答' : 'Q&A'} ${qa.id}：${isZh ? qa.question.zh : qa.question.en}`,
                            isZh ? qa.answer.zh : qa.answer.en,
                          )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Key Highlights 核心亮点 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-600" />
                <h4 className="font-serif font-bold text-sm tracking-wide text-stone-900">
                  {isZh ? '✨ 核心亮点与金句剖析' : '✨ Golden Highlights & Breakdown'}
                </h4>
              </div>

              <div className="space-y-2.5">
                {commentary.keyHighlights.map((hl) => (
                  <div
                    key={hl.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      theme === 'dark'
                        ? 'bg-neutral-800/40 border-neutral-700'
                        : 'bg-white border-stone-200 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onJumpToVerse(hl.verses[0])}
                          className="px-1.5 py-0.5 rounded bg-sacred-600 text-white font-mono text-[10px] font-bold"
                          title={isZh ? '在经文中定位' : 'Locate in text'}
                        >
                          v{hl.verses.join(',')}
                        </button>
                        <span className="font-serif font-bold text-xs text-stone-800">
                          {isZh ? hl.title.zh : hl.title.en}
                        </span>
                      </div>
                      {hl.badge && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          {isZh ? hl.badge.zh : hl.badge.en}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-stone-600">
                      {isZh ? hl.note.zh : hl.note.en}
                    </p>
                    <div className="flex justify-end mt-1">
                      {report(`${isZh ? '核心亮点' : 'Highlight'} ${hl.id}（v${hl.verses.join(',')}）：${isZh ? hl.title.zh : hl.title.en}`, isZh ? hl.note.zh : hl.note.en)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 字词注释 */}
            {commentary.verseNotes && commentary.verseNotes.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <BookText className="w-4 h-4 text-sacred-600" />
                  <h4 className="font-serif font-bold text-sm tracking-wide text-stone-900">
                    {isZh ? '📖 字词与背景注释' : '📖 Words & Background'}
                  </h4>
                </div>
                <dl className="space-y-2">
                  {commentary.verseNotes.map((n, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border text-xs leading-relaxed ${
                        theme === 'dark' ? 'bg-neutral-800/40 border-neutral-700' : 'bg-white border-stone-200 shadow-xs'
                      }`}
                    >
                      <dt className="flex items-center gap-1.5 mb-1">
                        <button
                          onClick={() => onJumpToVerse(n.verse)}
                          className="px-1.5 py-0.5 rounded bg-stone-200/70 text-stone-700 font-mono text-[10px] font-bold hover:bg-sacred-600 hover:text-white transition-colors"
                          title={isZh ? '在经文中定位' : 'Locate in text'}
                        >
                          v{n.verse}
                        </button>
                        {n.word && <span className="font-serif font-bold text-stone-800">{n.word}</span>}
                      </dt>
                      <dd className="text-stone-600">{isZh ? n.note.zh : n.note.en}</dd>
                      <div className="flex justify-end mt-1">
                        {report(`${isZh ? '字词注释' : 'Word note'} v${n.verse}${n.word ? ` ${n.word}` : ''}`, isZh ? n.note.zh : n.note.en)}
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Section 3: Life Takeaway 现代生活共鸣 */}
            <div className={`p-4 rounded-2xl border ${
              theme === 'dark'
                ? 'bg-gradient-to-br from-neutral-800/80 to-neutral-900 border-neutral-700'
                : 'bg-gradient-to-br from-amber-50 to-orange-50/40 border-amber-200'
            }`}>
              <div className="flex items-center gap-1.5 text-xs font-bold text-sacred-700 mb-2">
                <HeartHandshake className="w-4 h-4" />
                <span>{isZh ? '今天与你的心：生活启发' : 'Takeaway for Modern Life'}</span>
              </div>
              <p className="text-xs leading-relaxed text-stone-700 font-serif italic">
                "{isZh ? commentary.lifeTakeaway.zh : commentary.lifeTakeaway.en}"
              </p>
              <div className="flex justify-end mt-1.5">{report(isZh ? '生活启发' : 'Takeaway', isZh ? commentary.lifeTakeaway.zh : commentary.lifeTakeaway.en)}</div>
            </div>

            <Disclaimer isZh={isZh} />
            <a
              href={feedbackUrl(
                { bookId: commentary.bookId, bookName: isZh ? bookNameZh : bookNameEn, chapter, status: commentary.status, section: isZh ? '本章解经（整体）' : 'Whole chapter' },
                uiLang,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border text-xs transition-colors ${
                theme === 'dark' ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300/70 hover:bg-stone-100'
              }`}
            >
              <Flag className="w-3.5 h-3.5 text-sacred-600" />
              {isZh ? '发现本章解经有错误？告诉我们' : 'Found a mistake in these notes? Tell us'}
            </a>
          </>
        ) : (
          /* Empty State: When commentary is not yet written for this chapter */
          <div className="text-center py-10 px-4 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100/60 text-amber-700 flex items-center justify-center mx-auto">
              <BookMarked className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-serif font-bold text-base text-stone-800 mb-1">
                {isZh ? '本章解经正在打磨中' : 'Commentary in Progress'}
              </h4>
              <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                {isZh 
                  ? '本章经文可以正常阅读，解经内容正在逐章补充中，敬请期待。'
                  : 'You can read this chapter now. Commentary is being added chapter by chapter.'}
              </p>
            </div>

            {/* Suggestion to view Genesis 1 or John 1 */}
            {onGoToSampleChapter && (
              <div className="pt-2 border-t border-stone-200/60 space-y-2">
                <div className="text-xs font-semibold text-stone-700">
                  {isZh ? '推荐先体验已有的精彩示范章节：' : 'Explore Featured Sample Chapters:'}
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <button
                    onClick={() => onGoToSampleChapter('genesis', 1)}
                    className="px-3 py-1.5 rounded-xl bg-sacred-600 hover:bg-sacred-700 text-white text-xs font-medium transition-all shadow-xs"
                  >
                    {isZh ? '📖 创世记 第 1 章 (起初与光)' : '📖 Genesis Ch. 1'}
                  </button>
                  <button
                    onClick={() => onGoToSampleChapter('john', 1)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-all shadow-xs"
                  >
                    {isZh ? '✨ 约翰福音 第 1 章 (太初有道)' : '✨ John Ch. 1'}
                  </button>
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </aside>
    </div>
  );
};

const StatusBadge: React.FC<{ commentary: ChapterCommentary; isZh: boolean; theme: ThemeMode }> = ({ commentary, isZh, theme }) => {
  const reviewed = commentary.status === 'reviewed';
  const dark = theme === 'dark';
  return (
    <div
      className={`flex items-start gap-2 px-3 py-2 rounded-xl border text-[11px] leading-relaxed ${
        reviewed
          ? dark
            ? 'bg-emerald-900/20 border-emerald-800/50 text-emerald-300'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : dark
            ? 'bg-neutral-800/50 border-neutral-700 text-stone-300'
            : 'bg-stone-100/80 border-stone-200 text-stone-600'
      }`}
    >
      {reviewed ? <ShieldCheck className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> : <Bot className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />}
      <span>
        {reviewed
          ? isZh
            ? `AI 辅助撰写，已由 ${commentary.review?.by ?? '同工'} 审核${commentary.review?.at ? `（${commentary.review.at}）` : ''}`
            : `AI-assisted, reviewed by ${commentary.review?.by ?? 'our team'}${commentary.review?.at ? ` (${commentary.review.at})` : ''}`
          : isZh
            ? 'AI 生成草稿，尚未经过人工审核，请带着思考阅读'
            : 'AI-generated draft, not yet reviewed by a person. Read thoughtfully.'}
      </span>
    </div>
  );
};

const ReportLink: React.FC<{ href: string; isZh: boolean }> = ({ href, isZh }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1 text-[10px] text-stone-500 opacity-60 hover:opacity-100 hover:text-sacred-700 transition-opacity"
    title={isZh ? '这里有错误或不妥？在 GitHub 上告诉我们' : 'Something wrong here? Tell us on GitHub'}
  >
    <Flag className="w-3 h-3" />
    {isZh ? '有问题？' : 'Report'}
  </a>
);

const Disclaimer: React.FC<{ isZh: boolean }> = ({ isZh }) => (
  <p className="flex items-start gap-1.5 text-[11px] leading-relaxed opacity-60 pt-2 border-t border-stone-200/50">
    <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
    <span>
      {isZh
        ? '本站解经由 AI 辅助撰写，仅供学习参考，请以圣经本身为准，也欢迎与你所在教会的牧者交流。'
        : 'Commentary on this site is AI-assisted and meant as a study aid. Let Scripture itself be the final word, and talk with your local church leaders.'}{' '}
      <a
        href={PAGE_PATHS.about}
        onClick={(e) => {
          e.preventDefault();
          navigate(PAGE_PATHS.about);
        }}
        className="underline underline-offset-2 hover:opacity-100"
      >
        {isZh ? '了解我们如何撰写与审核' : 'How we write and review'}
      </a>
    </span>
  </p>
);
