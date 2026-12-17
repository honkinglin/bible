import React from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Copy, 
  Check, 
  Sparkles, 
  HelpCircle,
  Bookmark,
  ImageIcon,
  MessageSquareText,
} from 'lucide-react';
import { BookMeta, ChapterData, ViewMode, FontSize, ThemeMode, TranslationMeta, verseText } from '../types/bible';
import { ChapterCommentary } from '../types/commentary';
import { TranslationCredits } from './TranslationCredits';
import { navigate, PAGE_PATHS } from '../lib/router';
import { isBookmarked, toggleBookmark, useBookmarks } from '../lib/bookmarks';

// 分享图对话框（含二维码库）只在第一次点击时下载
const ShareDialog = React.lazy(() => import('./ShareDialog'));

interface BibleReaderProps {
  book: BookMeta;
  chapterData: ChapterData;
  commentary: ChapterCommentary | null;
  translations: TranslationMeta[];
  viewMode: ViewMode;
  zhVersion: string;
  enVersion: string;
  fontSize: FontSize;
  theme: ThemeMode;
  uiLang: 'zh' | 'en';
  onPrevChapter: () => void;
  onNextChapter: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  selectedVerse: number | null;
  onSelectVerse: (verseNum: number) => void;
  onOpenCommentaryForVerse?: (verseNum: number) => void;
  /** 章末的额外内容（读经计划卡片） */
  planSlot?: React.ReactNode;
}

export const BibleReader: React.FC<BibleReaderProps> = ({
  book,
  chapterData,
  commentary,
  translations,
  viewMode,
  zhVersion,
  enVersion,
  fontSize,
  theme,
  uiLang,
  onPrevChapter,
  onNextChapter,
  hasPrev,
  hasNext,
  selectedVerse,
  onSelectVerse,
  onOpenCommentaryForVerse,
  planSlot,
}) => {
  const [copiedVerse, setCopiedVerse] = React.useState<number | null>(null);
  const [shareVerse, setShareVerse] = React.useState<number | null>(null);
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const bookmarks = useBookmarks();

  // 收集哪些节有解经重点和问答
  const highlightedVersesMap = React.useMemo(() => {
    const map = new Map<number, { isHighlight: boolean; hasQA: boolean; title?: string }>();
    if (!commentary) return map;

    commentary.keyHighlights?.forEach(h => {
      h.verses.forEach(v => {
        map.set(v, {
          isHighlight: true,
          hasQA: map.get(v)?.hasQA || false,
          title: isZh ? h.title.zh : h.title.en
        });
      });
    });

    commentary.qaList?.forEach(q => {
      q.relatedVerses?.forEach(v => {
        const cur = map.get(v) || { isHighlight: false, hasQA: false };
        map.set(v, { ...cur, hasQA: true });
      });
    });

    return map;
  }, [commentary, isZh]);

  const getFontSizeClass = () => {
    switch (fontSize) {
      case 'sm': return 'text-sm leading-relaxed';
      case 'lg': return 'text-lg leading-loose';
      case 'xl': return 'text-xl leading-loose';
      case 'base':
      default: return 'text-base leading-relaxed';
    }
  };

  const getEnFontSizeClass = () => {
    switch (fontSize) {
      case 'sm': return 'text-xs leading-relaxed';
      case 'lg': return 'text-base leading-relaxed';
      case 'xl': return 'text-lg leading-relaxed';
      case 'base':
      default: return 'text-sm leading-relaxed';
    }
  };

  const zhMeta = translations.find((t) => t.id === zhVersion);
  const enMeta = translations.find((t) => t.id === enVersion);
  const zhShort = zhMeta?.short ?? '';
  const enShort = enMeta?.short ?? '';
  const shownTranslations = [viewMode !== 'en' ? zhMeta : undefined, viewMode !== 'zh' ? enMeta : undefined].filter(
    (t): t is TranslationMeta => !!t,
  );

  const handleCopy = (verseNum: number, zhText: string, enText: string) => {
    const ref = `${chapterData.chapter}:${verseNum}`;
    const zhLine = `${zhText.replace(/[\[\]]/g, '')}（${book.nameZh} ${ref} ${zhShort}）`;
    const enLine = `${enText} (${book.nameEn} ${ref} ${enShort})`;
    const copyText = viewMode === 'zh' ? zhLine : viewMode === 'en' ? enLine : `${zhLine}\n${enLine}`;
    navigator.clipboard?.writeText(copyText).catch(() => {});
    setCopiedVerse(verseNum);
    setTimeout(() => setCopiedVerse(null), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-8 transition-colors">
      {/* Chapter Title Banner */}
      <div className="text-center mb-10 pb-6 border-b border-stone-200/50">
        <div className="text-xs uppercase tracking-widest text-sacred-600 font-bold mb-2">
          {isZh ? book.categoryZh : book.categoryEn} · {book.testament === 'OT' ? (isZh ? '旧约' : 'Old Testament') : (isZh ? '新约' : 'New Testament')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight mb-2">
          {book.nameZh} <span className="opacity-40 font-light text-2xl">| {book.nameEn}</span>
        </h1>
        <div className="font-serif text-lg text-sacred-700/90 font-medium">
          {isZh ? `第 ${chapterData.chapter} 章` : `Chapter ${chapterData.chapter}`}
        </div>

        {/* If commentary has chapter subtitle / fun title */}
        {commentary?.subtitle && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-100/70 text-amber-900 border border-amber-200/60">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>{isZh ? commentary.subtitle.zh : commentary.subtitle.en}</span>
          </div>
        )}
      </div>

      {/* Verses List */}
      <div className="space-y-4">
        {chapterData.verses.map((item) => {
          const vNum = item.verse;
          const meta = highlightedVersesMap.get(vNum);
          const isSelected = selectedVerse === vNum;
          const marked = isBookmarked(bookmarks, book.id, chapterData.chapter, vNum);
          const bookmarkLabel = marked
            ? isZh ? '取消书签' : 'Remove bookmark'
            : isZh ? '加入书签' : 'Bookmark this verse';
          const zhText = verseText(item, zhVersion);
          const enText = verseText(item, enVersion);

          return (
            <div
              key={vNum}
              id={`verse-${vNum}`}
              onClick={() => onSelectVerse(vNum)}
              className={`group relative p-3 sm:p-4 rounded-xl transition-all duration-200 cursor-pointer border ${
                isSelected
                  ? isDark
                    ? 'bg-amber-900/25 border-amber-700/60 ring-2 ring-amber-500/30 shadow-sm'
                    : 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-400/40 shadow-sm'
                  : meta?.isHighlight
                  ? isDark
                    ? 'bg-amber-900/10 border-amber-800/40 hover:bg-amber-900/20'
                    : 'bg-amber-50/40 border-amber-200/70 hover:bg-amber-50/70'
                  : theme === 'dark'
                  ? 'border-transparent hover:bg-neutral-800/60 hover:border-neutral-700/60'
                  : 'border-transparent hover:bg-stone-100/70 hover:border-stone-200/60'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Verse Number & Badges */}
                <div className="flex flex-col items-center pt-0.5 min-w-[28px]">
                  <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                    meta?.isHighlight
                      ? 'bg-sacred-600 text-white shadow-xs'
                      : 'text-stone-400 group-hover:text-sacred-600'
                  }`}>
                    {vNum}
                  </span>

                  {marked && (
                    <Bookmark
                      className="mt-1 w-3.5 h-3.5 text-sacred-600 fill-current"
                      aria-label={isZh ? '已加入书签' : 'Bookmarked'}
                    />
                  )}

                  {meta?.hasQA && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectVerse(vNum);
                        if (onOpenCommentaryForVerse) onOpenCommentaryForVerse(vNum);
                      }}
                      title={isZh ? '点击查看该节精彩问答' : 'Click to read Q&A for this verse'}
                      className="mt-1 text-amber-500 hover:text-amber-600 p-0.5"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Verse Content */}
                <div className="flex-1 space-y-2">
                  {/* Chinese Text */}
                  {(viewMode === 'bilingual' || viewMode === 'zh') && (
                    <p className={`font-serif tracking-normal text-justify ${getFontSizeClass()} ${
                      isDark
                        ? meta?.isHighlight ? 'font-medium text-stone-50' : 'text-stone-200'
                        : meta?.isHighlight ? 'font-medium text-stone-900' : 'text-stone-800'
                    }`}>
                      {zhText ? renderSuppliedWords(zhText) : <MissingVerse isZh={isZh} merged={zhMeta?.mergesVerses} />}
                    </p>
                  )}

                  {/* English Text */}
                  {(viewMode === 'bilingual' || viewMode === 'en') && (
                    <p className={`font-sans tracking-wide opacity-80 text-justify ${getEnFontSizeClass()} ${
                      viewMode === 'bilingual'
                        ? isDark ? 'italic text-stone-400' : 'italic text-stone-600'
                        : isDark ? 'text-stone-200' : 'text-stone-800'
                    }`}>
                      {enText || <MissingVerse isZh={isZh} merged={enMeta?.mergesVerses} />}
                    </p>
                  )}

                  {/* Highlight Tag Annotation */}
                  {meta?.title && (
                    <div className="pt-1 flex items-center gap-1.5 text-xs text-sacred-700 font-medium">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{meta.title}</span>
                    </div>
                  )}
                </div>

                {/* Right Actions (Copy, Insight Quick Link) */}
                {/* 手机上只在选中的那节显示，竖着排，不占经文的宽度；平板以上悬停时显示 */}
                <div
                  className={`transition-opacity items-center gap-1 ${
                    isSelected
                      ? 'flex flex-col sm:flex-row opacity-100'
                      : 'hidden sm:flex opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                  }`}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(vNum, zhText, enText);
                    }}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/50"
                    title={isZh ? '复制本节经文' : 'Copy verse'}
                  >
                    {copiedVerse === vNum ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBookmark(book.id, chapterData.chapter, vNum);
                    }}
                    className={`p-1.5 rounded-lg hover:bg-stone-200/50 ${marked ? 'text-sacred-600' : 'text-stone-400 hover:text-stone-700'}`}
                    title={bookmarkLabel}
                    aria-label={bookmarkLabel}
                    aria-pressed={marked}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${marked ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShareVerse(vNum);
                    }}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/50"
                    title={isZh ? '生成分享图片' : 'Share as image'}
                    aria-label={isZh ? '生成分享图片' : 'Share as image'}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>

                  {meta && onOpenCommentaryForVerse && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectVerse(vNum);
                        onOpenCommentaryForVerse(vNum);
                      }}
                      className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-100"
                      title={isZh ? '查看解经' : 'View Commentary'}
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {planSlot}

      {/* Chapter Pagination Footer */}
      <div className="mt-14 pt-6 border-t border-stone-200/60 flex items-center justify-between">
        <button
          onClick={onPrevChapter}
          disabled={!hasPrev}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            hasPrev
              ? isDark
                ? 'bg-neutral-800 hover:bg-neutral-700 text-stone-200 border border-neutral-700'
                : 'bg-white hover:bg-sacred-50 text-stone-700 hover:text-sacred-700 border border-stone-200 shadow-xs'
              : 'opacity-30 cursor-not-allowed text-stone-400'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{isZh ? '上一章' : 'Previous'}</span>
        </button>

        <div className="text-xs text-stone-400 font-mono">
          {book.nameZh} · {chapterData.chapter} / {book.totalChapters}
        </div>

        <button
          onClick={onNextChapter}
          disabled={!hasNext}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            hasNext
              ? isDark
                ? 'bg-neutral-800 hover:bg-neutral-700 text-stone-200 border border-neutral-700'
                : 'bg-white hover:bg-sacred-50 text-stone-700 hover:text-sacred-700 border border-stone-200 shadow-xs'
              : 'opacity-30 cursor-not-allowed text-stone-400'
          }`}
        >
          <span>{isZh ? '下一章' : 'Next'}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <footer className="mt-10 pt-4 border-t border-stone-200/50 text-[11px] leading-relaxed opacity-60 space-y-3">
        <TranslationCredits translations={shownTranslations} isZh={isZh} />
        <a
          href={PAGE_PATHS.about}
          onClick={(e) => {
            e.preventDefault();
            navigate(PAGE_PATHS.about);
          }}
          className="inline-block underline hover:opacity-100"
        >
          {isZh ? '关于本站 · 我们如何撰写解经' : 'About this site · How our notes are written'}
        </a>
      </footer>

      {shareVerse !== null && (
        <React.Suspense fallback={null}>
          <ShareDialog
            book={book}
            chapterData={chapterData}
            startVerse={shareVerse}
            translations={translations}
            zhVersion={zhVersion}
            enVersion={enVersion}
            viewMode={viewMode}
            hasCommentary={!!commentary}
            uiLang={uiLang}
            theme={theme}
            onClose={() => setShareVerse(null)}
          />
        </React.Suspense>
      )}
    </div>
  );
};

/** 和合本用 [ ] 标出原文没有、翻译时补充的字，这里改为浅色显示 */
function renderSuppliedWords(text: string): React.ReactNode {
  if (!text.includes('[')) return text;
  return text.split(/(\[[^\]]*\])/).map((part, i) =>
    part.startsWith('[') && part.endsWith(']') ? (
      <span key={i} className="opacity-55" title="原文没有，翻译时补充的字">
        {part.slice(1, -1)}
      </span>
    ) : (
      part
    ),
  );
}

const MissingVerse: React.FC<{ isZh: boolean; merged?: boolean }> = ({ isZh, merged }) => (
  <span className="text-xs italic opacity-50">
    {merged
      ? isZh
        ? '（此译本把本节与前一节合并翻译，内容见上一节）'
        : '(This translation combines this verse with the previous one; see above.)'
      : isZh
        ? '（此译本在本节无对应经文，多因古抄本差异）'
        : '(Not included in this translation, usually due to manuscript differences)'}
  </span>
);

