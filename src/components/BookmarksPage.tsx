import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark as BookmarkIcon, Trash2, Undo2 } from 'lucide-react';
import type { BookDetailData, BookMeta, ThemeMode, UiLang, ViewMode } from '../types/bible';
import { verseText } from '../types/bible';
import { buildPath, navigate } from '../lib/router';
import { usePersistentState, oneOf } from '../lib/storage';
import { standaloneVerseText } from '../lib/verseText';
import { fetchBookData } from '../services/bibleService';
import {
  bookmarkKey,
  removeBookmark,
  restoreBookmark,
  sortBookmarks,
  useBookmarks,
  type Bookmark,
  type BookmarkOrder,
} from '../lib/bookmarks';

interface BookmarksPageProps {
  books: BookMeta[];
  viewMode: ViewMode;
  zhVersion: string;
  enVersion: string;
  uiLang: UiLang;
  theme: ThemeMode;
  backLabel: string | null;
  onBack: () => void;
}

export const BookmarksPage: React.FC<BookmarksPageProps> = ({ books, viewMode, zhVersion, enVersion, uiLang, theme, backLabel, onBack }) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const bookmarks = useBookmarks();
  const [order, setOrder] = usePersistentState<BookmarkOrder>('bookmarkOrder', 'recent', oneOf('recent', 'bible'));
  const [bookData, setBookData] = useState<Record<string, BookDetailData>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  const [removed, setRemoved] = useState<Bookmark | null>(null);

  useEffect(() => {
    document.title = isZh ? '我的书签 | 圣经微光' : 'Bookmarks | Bible Insights';
    window.scrollTo({ top: 0 });
  }, [isZh]);

  // 载入书签涉及的书卷经文（已缓存的书卷不会重复下载）
  const neededBooks = useMemo(() => [...new Set(bookmarks.map((b) => b.bookId))].sort().join(','), [bookmarks]);
  useEffect(() => {
    const ids = neededBooks ? neededBooks.split(',') : [];
    let cancelled = false;
    Promise.all(ids.map((id) => fetchBookData(id).then((d) => [id, d] as const)))
      .then((entries) => !cancelled && setBookData(Object.fromEntries(entries)))
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, [neededBooks]);

  // 撤销提示几秒后自动消失
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 6000);
    return () => clearTimeout(t);
  }, [removed]);

  const sorted = sortBookmarks(bookmarks, order, books);
  const card = `rounded-2xl border ${isDark ? 'bg-neutral-900/60 border-neutral-800' : 'bg-white/70 border-stone-200'}`;
  const track = `inline-flex p-0.5 rounded-lg text-xs ${isDark ? 'bg-neutral-800' : 'bg-stone-200/70'}`;
  const segment = (active: boolean) =>
    `px-3 py-1 rounded-md font-medium transition-colors ${
      active ? (isDark ? 'bg-neutral-600 text-white' : 'bg-white text-stone-900 shadow-xs') : 'opacity-60 hover:opacity-100'
    }`;

  const refOf = (b: Bookmark) => {
    const meta = books.find((x) => x.id === b.bookId);
    const name = meta ? (isZh ? meta.nameZh : meta.nameEn) : b.bookId;
    return `${name} ${b.chapter}:${b.verse}`;
  };

  const textsOf = (b: Bookmark) => {
    const item = bookData[b.bookId]?.chapters.find((c) => c.chapter === b.chapter)?.verses.find((v) => v.verse === b.verse);
    if (!item) return null;
    return {
      zh: viewMode !== 'en' ? standaloneVerseText(verseText(item, zhVersion), 'zh') : '',
      en: viewMode !== 'zh' ? standaloneVerseText(verseText(item, enVersion), 'en') : '',
    };
  };

  const remove = (b: Bookmark) => {
    removeBookmark(b);
    setRemoved(b);
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm opacity-70 hover:opacity-100">
        <ArrowLeft className="w-4 h-4" />
        {backLabel ? (isZh ? `返回 ${backLabel}` : `Back to ${backLabel}`) : isZh ? '返回阅读' : 'Back to reading'}
      </button>

      <div>
        <h1 className="text-3xl font-serif font-bold flex items-center gap-2.5">
          <BookmarkIcon className="w-7 h-7 text-sacred-600" />
          {isZh ? '我的书签' : 'Bookmarks'}
        </h1>
        <p className="mt-2 text-sm opacity-70 leading-relaxed">
          {isZh
            ? '读经时点经文旁的书签图标就能加进来。书签只保存在这台设备的浏览器里，不需要登录；清除浏览器数据会一并删除。'
            : 'Tap the bookmark icon beside any verse to add it here. Bookmarks are saved in this browser only, no sign-in needed; clearing browser data removes them.'}
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className={`${card} p-8 text-center`}>
          <BookmarkIcon className="w-8 h-8 mx-auto text-sacred-600 opacity-60" />
          <p className="mt-3 font-serif text-lg">{isZh ? '还没有书签' : 'No bookmarks yet'}</p>
          <p className="mt-1 text-sm opacity-70">
            {isZh ? '在阅读页点一节经文，再点书签图标。' : 'In the reader, tap a verse, then tap the bookmark icon.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-sm opacity-70">{isZh ? `共 ${sorted.length} 节` : `${sorted.length} ${sorted.length === 1 ? 'verse' : 'verses'}`}</span>
            <div className={track} role="group" aria-label={isZh ? '排序' : 'Sort'}>
              <button className={segment(order === 'recent')} aria-pressed={order === 'recent'} onClick={() => setOrder('recent')}>
                {isZh ? '最近添加' : 'Recent'}
              </button>
              <button className={segment(order === 'bible')} aria-pressed={order === 'bible'} onClick={() => setOrder('bible')}>
                {isZh ? '圣经顺序' : 'Bible order'}
              </button>
            </div>
          </div>

          <ul className={`${card} divide-y ${isDark ? 'divide-neutral-800' : 'divide-stone-200'}`}>
            {sorted.map((b) => {
              const texts = textsOf(b);
              const path = buildPath(b.bookId, b.chapter, b.verse);
              return (
                <li key={bookmarkKey(b)} className="flex items-start gap-2 p-4 sm:p-5">
                  <a
                    href={path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(path);
                    }}
                    className="flex-1 min-w-0 group"
                  >
                    <div className="text-sm font-bold text-sacred-700 group-hover:underline">{refOf(b)}</div>
                    {texts ? (
                      <div className="mt-1 space-y-1">
                        {texts.zh && <p className="font-serif leading-relaxed">{texts.zh}</p>}
                        {texts.en && <p className={`text-sm leading-relaxed ${viewMode === 'bilingual' ? 'italic opacity-70' : ''}`}>{texts.en}</p>}
                      </div>
                    ) : (
                      <p className="mt-1 text-sm opacity-50">
                        {loadFailed ? (isZh ? '经文载入失败' : 'Could not load the verse') : isZh ? '载入中…' : 'Loading…'}
                      </p>
                    )}
                  </a>
                  <button
                    onClick={() => remove(b)}
                    className={`p-2 rounded-lg opacity-50 hover:opacity-100 ${isDark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}
                    title={isZh ? `删除书签 ${refOf(b)}` : `Remove bookmark ${refOf(b)}`}
                    aria-label={isZh ? `删除书签 ${refOf(b)}` : `Remove bookmark ${refOf(b)}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {removed && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 pl-4 pr-2 py-2 rounded-xl shadow-lg text-sm ${
            isDark ? 'bg-neutral-100 text-neutral-900' : 'bg-stone-900 text-white'
          }`}
        >
          {isZh ? `已删除 ${refOf(removed)}` : `Removed ${refOf(removed)}`}
          <button
            onClick={() => {
              restoreBookmark(removed);
              setRemoved(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium text-sacred-500 hover:bg-white/10"
          >
            <Undo2 className="w-3.5 h-3.5" />
            {isZh ? '撤销' : 'Undo'}
          </button>
        </div>
      )}
    </div>
  );
};
