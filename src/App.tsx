import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  BookMeta,
  BookDetailData,
  TranslationMeta,
  ViewMode,
  ThemeMode,
  FontSize,
  UiLang,
} from './types/bible';
import { ChapterCommentary } from './types/commentary';
import { fetchBooksList, fetchBookData, fetchCommentary, fetchTranslations } from './services/bibleService';
import { useRoute, navigate, buildPath, PAGE_PATHS } from './lib/router';
import { usePersistentState, readStored, writeStored, oneOf, isString, isBoolean } from './lib/storage';
import { beforeSendMiddleware } from './lib/analytics';
import { useMediaQuery } from './lib/useMediaQuery';
import { Header } from './components/Header';
import { BibleReader } from './components/BibleReader';
import { CommentaryPanel } from './components/CommentaryPanel';
import { BookSelectorModal } from './components/BookSelectorModal';
import { ChapterSelectorModal } from './components/ChapterSelectorModal';
import { SearchDialog, type SearchTarget } from './components/SearchDialog';
import { AboutPage } from './components/AboutPage';
import { PlanPage } from './components/PlanPage';
import { BookmarksPage } from './components/BookmarksPage';
import { HomePage } from './components/HomePage';
import { PlanChapterCard } from './components/PlanChapterCard';
import { Loader2 } from 'lucide-react';

interface ReadingPosition {
  bookId: string;
  chapter: number;
}

const isReadingPosition = (v: unknown): v is ReadingPosition =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as ReadingPosition).bookId === 'string' &&
  typeof (v as ReadingPosition).chapter === 'number';

const DESKTOP_QUERY = '(min-width: 1024px)';

export default function App() {
  const route = useRoute();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const [books, setBooks] = useState<BookMeta[]>([]);
  const [translations, setTranslations] = useState<TranslationMeta[]>([]);
  const [bookDetail, setBookDetail] = useState<BookDetailData | null>(null);
  const [commentary, setCommentary] = useState<ChapterCommentary | null>(null);
  const [loadError, setLoadError] = useState(false);

  // 阅读偏好：保存在 localStorage，下次打开自动恢复
  const [viewMode, setViewMode] = usePersistentState<ViewMode>('viewMode', 'bilingual', oneOf('bilingual', 'zh', 'en'));
  const [zhVersion, setZhVersion] = usePersistentState<string>('zhVersion', 'zh_cuv', isString);
  const [enVersion, setEnVersion] = usePersistentState<string>('enVersion', 'en_bsb', isString);
  const [theme, setTheme] = usePersistentState<ThemeMode>('theme', 'parchment', oneOf('light', 'parchment', 'dark'));
  const [fontSize, setFontSize] = usePersistentState<FontSize>('fontSize', 'base', oneOf('sm', 'base', 'lg', 'xl'));
  const [uiLang, setUiLang] = usePersistentState<UiLang>('uiLang', 'zh', oneOf('zh', 'en'));

  // 解经面板：桌面端记住开关状态；手机端是底部弹层，默认收起
  const [showCommentary, setShowCommentary] = useState<boolean>(
    () => window.matchMedia(DESKTOP_QUERY).matches && readStored('showCommentary', true, isBoolean),
  );
  const toggleCommentary = useCallback(
    (next?: boolean) => {
      setShowCommentary((prev) => {
        const value = next ?? !prev;
        if (isDesktop) writeStored('showCommentary', value);
        return value;
      });
    },
    [isDesktop],
  );

  const [selectedVerse, setSelectedVerse] = useState<number | null>(route.verse);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isChapterModalOpen, setIsChapterModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // 快捷键：/ 或 Ctrl/⌘+K 打开搜索（正在输入文字时不拦截 /）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 当前位置完全由 URL 决定
  const currentBook = route.page === 'reader' ? books.find((b) => b.id === route.bookId) ?? null : null;
  const currentChapter = route.chapter ?? 1;
  // 首页、「关于」「读经计划」这类不显示经文的页面
  const isAbout = route.page !== 'reader';

  // 在独立页面时，顶栏和选择器显示上次读到的位置，「返回阅读」也回到那里
  const lastPosition = isAbout ? readStored<ReadingPosition | null>('lastPosition', null, isReadingPosition) : null;
  const lastBook = lastPosition ? books.find((b) => b.id === lastPosition.bookId) ?? null : null;
  const displayBook = isAbout ? lastBook : currentBook;
  const displayChapter = isAbout && lastBook && lastPosition ? Math.min(lastPosition.chapter, lastBook.totalChapters) : currentChapter;

  // 1. 载入书卷目录和译本列表
  useEffect(() => {
    Promise.all([fetchBooksList(), fetchTranslations()])
      .then(([bookList, translationList]) => {
        setBooks(bookList);
        setTranslations(translationList);
      })
      .catch((err) => {
        console.error('Failed to load manifests', err);
        setLoadError(true);
      });
  }, []);

  // 保存的译本已不存在时（例如去掉了有版权的译本），回落到第一个可用译本
  useEffect(() => {
    if (!translations.length) return;
    const ensure = (lang: 'zh' | 'en', current: string, set: (v: string) => void) => {
      const available = translations.filter((t) => t.lang === lang);
      if (available.length && !available.some((t) => t.id === current)) set(available[0].id);
    };
    ensure('zh', zhVersion, setZhVersion);
    ensure('en', enVersion, setEnVersion);
  }, [translations, zhVersion, enVersion, setZhVersion, setEnVersion]);

  // 2. 书卷不存在时回首页；缺章或章号太大时改成有效的章
  useEffect(() => {
    if (!books.length || route.page !== 'reader') return;
    const book = books.find((b) => b.id === route.bookId);
    if (!book) {
      navigate(PAGE_PATHS.home, { replace: true });
      return;
    }
    if (!route.chapter || route.chapter > book.totalChapters) {
      navigate(buildPath(book.id, Math.min(route.chapter ?? 1, book.totalChapters)), { replace: true });
    }
  }, [books, route.page, route.bookId, route.chapter]);

  // 3. 载入书卷经文
  useEffect(() => {
    if (!currentBook) return;
    let cancelled = false;
    fetchBookData(currentBook.id)
      .then((data) => !cancelled && setBookDetail(data))
      .catch((err) => {
        console.error(`Failed to load ${currentBook.id}`, err);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [currentBook]);

  // 4. 载入本章解经，并记录阅读进度
  useEffect(() => {
    if (!currentBook) return;
    let cancelled = false;
    setCommentary(null);
    fetchCommentary(currentBook.id, currentChapter).then((comm) => !cancelled && setCommentary(comm));
    writeStored('lastPosition', { bookId: currentBook.id, chapter: currentChapter });
    document.title = `${currentBook.nameZh} ${currentChapter} · ${currentBook.nameEn} ${currentChapter} | 圣经微光`;
    return () => {
      cancelled = true;
    };
  }, [currentBook, currentChapter]);

  // URL 里的节号变化（前进/后退、打开分享链接）时同步选中状态
  useEffect(() => {
    setSelectedVerse(route.verse);
  }, [route.verse, route.bookId, route.chapter]);

  const loading = !currentBook || !bookDetail || bookDetail.book.id !== currentBook.id;
  const currentChapterData = loading ? null : bookDetail!.chapters.find((c) => c.chapter === currentChapter) ?? null;

  // 换章后：有节号就滚动到该节，否则回到顶部
  const lastScrolledKey = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!currentChapterData || !currentBook) return;
    const key = `${currentBook.id}/${currentChapter}`;
    if (lastScrolledKey.current === key) return;
    lastScrolledKey.current = key;
    const el = route.verse ? document.getElementById(`verse-${route.verse}`) : null;
    if (el) el.scrollIntoView({ block: 'center' });
    else window.scrollTo({ top: 0 });
  }, [currentChapterData, currentBook, currentChapter, route.verse]);

  const goTo = (bookId: string, chapter: number, verse?: number | null) => {
    navigate(buildPath(bookId, chapter, verse));
  };

  const handleSelectVerse = (verseNum: number) => {
    if (!currentBook) return;
    setSelectedVerse(verseNum);
    navigate(buildPath(currentBook.id, currentChapter, verseNum), { replace: true });
  };

  const handleSearchSelect = ({ bookId, chapter, verse, openNotes }: SearchTarget) => {
    const sameChapter = currentBook?.id === bookId && currentChapter === chapter;
    navigate(buildPath(bookId, chapter, verse));
    if (openNotes) toggleCommentary(true);
    // 换章时由下面的滚动逻辑处理；同一章内要自己滚到那一节
    if (sameChapter && verse) setTimeout(() => document.getElementById(`verse-${verse}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
  };

  const handleJumpToVerse = (verseNum: number) => {
    handleSelectVerse(verseNum);
    if (!isDesktop) toggleCommentary(false);
    document.getElementById(`verse-${verseNum}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const prevTarget: ReadingPosition | null = !currentBook
    ? null
    : currentChapter > 1
      ? { bookId: currentBook.id, chapter: currentChapter - 1 }
      : currentBook.order > 1
        ? { bookId: books[currentBook.order - 2].id, chapter: books[currentBook.order - 2].totalChapters }
        : null;

  const nextTarget: ReadingPosition | null = !currentBook
    ? null
    : currentChapter < currentBook.totalChapters
      ? { bookId: currentBook.id, chapter: currentChapter + 1 }
      : currentBook.order < books.length
        ? { bookId: books[currentBook.order].id, chapter: 1 }
        : null;

  const themeClass = theme === 'dark' ? 'theme-dark' : theme === 'parchment' ? 'theme-parchment' : 'theme-light';
  const isZh = uiLang === 'zh';

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${themeClass}`}>
      <Header
        currentBook={displayBook}
        currentChapter={displayChapter}
        translations={translations}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        zhVersion={zhVersion}
        onZhVersionChange={setZhVersion}
        enVersion={enVersion}
        onEnVersionChange={setEnVersion}
        theme={theme}
        onThemeChange={setTheme}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        uiLang={uiLang}
        onUiLangChange={setUiLang}
        onOpenBookSelector={() => setIsBookModalOpen(true)}
        onOpenChapterSelector={() => setIsChapterModalOpen(true)}
        showCommentary={!isAbout && showCommentary}
        onToggleCommentary={() => toggleCommentary()}
        hasCommentary={!isAbout && !!commentary}
        isAbout={isAbout}
        onOpenSearch={() => setIsSearchOpen(true)}
        books={books}
      />

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto relative">
        <main className="flex-1 min-w-0">
          {route.page === 'home' ? (
            <HomePage
              books={books}
              translations={translations}
              lastPosition={lastBook && lastPosition ? { book: lastBook, chapter: displayChapter } : null}
              viewMode={viewMode}
              zhVersion={zhVersion}
              enVersion={enVersion}
              uiLang={uiLang}
              theme={theme}
              onOpenSearch={() => setIsSearchOpen(true)}
            />
          ) : route.page === 'plan' ? (
            <PlanPage
              books={books}
              uiLang={uiLang}
              theme={theme}
              backLabel={displayBook ? (isZh ? `${displayBook.nameZh} ${displayChapter}` : `${displayBook.nameEn} ${displayChapter}`) : null}
              onBack={() => navigate(displayBook ? buildPath(displayBook.id, displayChapter) : '/')}
            />
          ) : route.page === 'bookmarks' ? (
            <BookmarksPage
              books={books}
              viewMode={viewMode}
              zhVersion={zhVersion}
              enVersion={enVersion}
              uiLang={uiLang}
              theme={theme}
              backLabel={displayBook ? (isZh ? `${displayBook.nameZh} ${displayChapter}` : `${displayBook.nameEn} ${displayChapter}`) : null}
              onBack={() => navigate(displayBook ? buildPath(displayBook.id, displayChapter) : '/')}
            />
          ) : isAbout ? (
            <AboutPage
              books={books}
              translations={translations}
              uiLang={uiLang}
              theme={theme}
              backLabel={displayBook ? (isZh ? `${displayBook.nameZh} ${displayChapter}` : `${displayBook.nameEn} ${displayChapter}`) : null}
              onBack={() => navigate(displayBook ? buildPath(displayBook.id, displayChapter) : '/')}
            />
          ) : loadError ? (
            <div className="text-center py-20 opacity-70 px-6">
              {isZh ? '经文载入失败，请检查网络后刷新页面。' : 'Failed to load scripture. Please check your connection and refresh.'}
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 opacity-60">
              <Loader2 className="w-8 h-8 animate-spin text-sacred-600" />
              <p className="font-serif text-sm">{isZh ? '正在载入经文...' : 'Loading scriptures...'}</p>
            </div>
          ) : currentBook && currentChapterData ? (
            <BibleReader
              book={currentBook}
              chapterData={currentChapterData}
              commentary={commentary}
              translations={translations}
              viewMode={viewMode}
              zhVersion={zhVersion}
              enVersion={enVersion}
              fontSize={fontSize}
              theme={theme}
              uiLang={uiLang}
              onPrevChapter={() => prevTarget && goTo(prevTarget.bookId, prevTarget.chapter)}
              onNextChapter={() => nextTarget && goTo(nextTarget.bookId, nextTarget.chapter)}
              hasPrev={!!prevTarget}
              hasNext={!!nextTarget}
              selectedVerse={selectedVerse}
              onSelectVerse={handleSelectVerse}
              onOpenCommentaryForVerse={() => toggleCommentary(true)}
              planSlot={<PlanChapterCard books={books} bookId={currentBook.id} chapter={currentChapter} uiLang={uiLang} theme={theme} />}
            />
          ) : (
            <div className="text-center py-20 opacity-60">{isZh ? '暂无数据' : 'No data available'}</div>
          )}
        </main>

        {!isAbout && (
        <CommentaryPanel
          isOpen={showCommentary}
          onClose={() => toggleCommentary(false)}
          commentary={commentary}
          bookNameZh={currentBook?.nameZh || ''}
          bookNameEn={currentBook?.nameEn || ''}
          chapter={currentChapter}
          uiLang={uiLang}
          theme={theme}
          onJumpToVerse={handleJumpToVerse}
          onGoToSampleChapter={(bookId, ch) => goTo(bookId, ch)}
        />
        )}
      </div>

      <SearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelect={handleSearchSelect}
        uiLang={uiLang}
        theme={theme}
      />

      <BookSelectorModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        books={books}
        currentBookId={displayBook?.id || ''}
        onSelectBook={(b) => goTo(b.id, 1)}
        uiLang={uiLang}
        theme={theme}
      />

      <ChapterSelectorModal
        isOpen={isChapterModalOpen}
        onClose={() => setIsChapterModalOpen(false)}
        book={displayBook}
        currentChapter={displayChapter}
        onSelectChapter={(ch) => displayBook && goTo(displayBook.id, ch)}
        uiLang={uiLang}
        theme={theme}
      />

      {/* Vercel Web Analytics */}
      <Analytics mode="auto" beforeSend={beforeSendMiddleware} />
    </div>
  );
}
