import { BookMeta, BookDetailData, TranslationMeta } from '../types/bible';
import { ChapterCommentary, CommentaryStatus } from '../types/commentary';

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

let commentaryIndexPromise: Promise<Record<string, CommentaryStatus>> | null = null;

/** 哪些章节已有解经：{ "john_3": "draft" | "reviewed" } */
export function fetchCommentaryIndex(): Promise<Record<string, CommentaryStatus>> {
  commentaryIndexPromise ??= fetch('/data/commentaries/index.json')
    .then((res) => (res.ok ? res.json() : {}))
    .catch(() => ({}));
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
