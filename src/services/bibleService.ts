import { BookMeta, BookDetailData, TranslationMeta, VerseItem } from '../types/bible';
import { ChapterCommentary } from '../types/commentary';

const bookCache = new Map<string, BookDetailData>();
let booksManifestCache: BookMeta[] | null = null;
const commentaryCache = new Map<string, ChapterCommentary | null>();

export async function fetchBooksList(): Promise<BookMeta[]> {
  if (booksManifestCache) {
    return booksManifestCache;
  }
  const res = await fetch('/data/books.json');
  if (!res.ok) throw new Error('Failed to load books manifest');
  const data: BookMeta[] = await res.json();
  booksManifestCache = data;
  return data;
}

let translationsCache: TranslationMeta[] | null = null;

export async function fetchTranslations(): Promise<TranslationMeta[]> {
  if (translationsCache) return translationsCache;
  const res = await fetch('/data/translations.json');
  if (!res.ok) throw new Error('Failed to load translations manifest');
  translationsCache = (await res.json()) as TranslationMeta[];
  return translationsCache;
}

export async function fetchBookData(bookId: string): Promise<BookDetailData> {
  if (bookCache.has(bookId)) {
    return bookCache.get(bookId)!;
  }
  const res = await fetch(`/data/bible/${bookId}.json`);
  if (!res.ok) throw new Error(`Failed to load book data for ${bookId}`);
  const data: BookDetailData = await res.json();
  bookCache.set(bookId, data);
  return data;
}

let commentaryIndexPromise: Promise<Set<string>> | null = null;

/** 哪些章节已有解经：index.json 是 ["genesis_1", "john_3", ...] */
export function fetchCommentaryIndex(): Promise<Set<string>> {
  commentaryIndexPromise ??= fetch('/data/commentaries/index.json')
    .then((res) => (res.ok ? res.json() : []))
    // 兼容旧格式 { "john_3": "draft" }
    .then((data: unknown) => new Set(Array.isArray(data) ? (data as string[]) : Object.keys(data as object)))
    .catch(() => new Set<string>());
  return commentaryIndexPromise;
}

export async function fetchCommentary(bookId: string, chapter: number): Promise<ChapterCommentary | null> {
  const key = `${bookId}_${chapter}`;
  if (commentaryCache.has(key)) {
    return commentaryCache.get(key) || null;
  }

  try {
    const res = await fetch(`/data/commentaries/${bookId}_${chapter}.json`);
    if (!res.ok) {
      commentaryCache.set(key, null);
      return null;
    }
    const data: ChapterCommentary = await res.json();
    commentaryCache.set(key, data);
    return data;
  } catch {
    commentaryCache.set(key, null);
    return null;
  }
}

export interface DailyVerse {
  bookId: string;
  chapter: number;
  verses: VerseItem[];
}

let dailyVersesPromise: Promise<DailyVerse[]> | null = null;

/** 首页「今日经文」的精选经文（由 npm run data:daily 生成） */
export function fetchDailyVerses(): Promise<DailyVerse[]> {
  dailyVersesPromise ??= fetch('/data/daily-verses.json').then((res) => {
    if (!res.ok) throw new Error('Failed to load daily verses');
    return res.json() as Promise<DailyVerse[]>;
  });
  dailyVersesPromise.catch(() => (dailyVersesPromise = null));
  return dailyVersesPromise;
}
