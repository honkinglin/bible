/**
 * 首页「今日经文」：从下面这份精选经文里按日期轮换。
 * 首页只需要一两节经文，为此下载整卷书太重（诗篇约 730 KB），所以把用到的经文抽出来，
 * 写成一个小文件 public/data/daily-verses.json。
 *
 * 改了下面的列表或译本数据后运行：npm run data:daily
 * （单元测试会检查这个文件和经文数据是否一致。）
 */
import { fileURLToPath } from 'node:url';
import { DATA_DIR, getBook, loadBookVerses, writeJson, type Verse } from './lib/commentary.ts';

/** [书卷 id, 章, 起始节, 结束节]；一般一两节，最多三节。诗篇不选第 1 节（第 1 节常带「大卫的诗」这类标题） */
export const DAILY_VERSES: [string, number, number, number?][] = [
  ['genesis', 1, 1], ['genesis', 1, 27], ['exodus', 14, 14], ['exodus', 33, 14],
  ['numbers', 6, 24, 26], ['deuteronomy', 6, 4, 5], ['deuteronomy', 31, 6], ['joshua', 1, 9],
  ['ruth', 1, 16], ['1samuel', 16, 7], ['2chronicles', 7, 14], ['nehemiah', 8, 10], ['job', 19, 25],
  ['psalms', 16, 11], ['psalms', 19, 14], ['psalms', 23, 4], ['psalms', 27, 14], ['psalms', 34, 8],
  ['psalms', 37, 4], ['psalms', 46, 10], ['psalms', 51, 10], ['psalms', 90, 12], ['psalms', 103, 12],
  ['psalms', 119, 105], ['psalms', 121, 2], ['psalms', 139, 14], ['psalms', 147, 3],
  ['proverbs', 3, 5, 6], ['proverbs', 16, 3], ['proverbs', 18, 10], ['ecclesiastes', 3, 1],
  ['isaiah', 9, 6], ['isaiah', 26, 3], ['isaiah', 40, 31], ['isaiah', 41, 10], ['isaiah', 43, 2],
  ['isaiah', 53, 5], ['jeremiah', 29, 11], ['lamentations', 3, 22, 23], ['micah', 6, 8],
  ['habakkuk', 3, 17, 18], ['zephaniah', 3, 17],
  ['matthew', 5, 9], ['matthew', 6, 33], ['matthew', 11, 28], ['matthew', 28, 20], ['mark', 10, 45],
  ['luke', 1, 37], ['luke', 19, 10], ['john', 1, 14], ['john', 3, 16], ['john', 8, 32], ['john', 11, 25],
  ['john', 14, 6], ['john', 14, 27], ['john', 15, 5], ['john', 16, 33], ['acts', 1, 8],
  ['romans', 5, 8], ['romans', 8, 28], ['romans', 8, 38, 39], ['romans', 12, 2], ['romans', 15, 13],
  ['1corinthians', 13, 4], ['1corinthians', 13, 13], ['2corinthians', 5, 17], ['2corinthians', 12, 9],
  ['galatians', 2, 20], ['galatians', 5, 22, 23], ['ephesians', 2, 8], ['ephesians', 4, 32],
  ['philippians', 4, 6, 7], ['philippians', 4, 13], ['colossians', 3, 23], ['1thessalonians', 5, 16, 18],
  ['2timothy', 1, 7], ['hebrews', 11, 1], ['hebrews', 13, 8], ['james', 1, 5], ['1peter', 5, 7],
  ['1john', 1, 9], ['1john', 4, 19], ['revelation', 3, 20], ['revelation', 21, 4],
];

export interface DailyVerse {
  bookId: string;
  chapter: number;
  verses: Verse[];
}

export function buildDailyVerses(): DailyVerse[] {
  return DAILY_VERSES.map(([bookId, chapter, from, to = from]) => {
    getBook(bookId);
    const verses = (loadBookVerses(bookId)[chapter - 1] ?? []).filter((v) => v.verse >= from && v.verse <= to);
    if (verses.length !== to - from + 1) throw new Error(`今日经文 ${bookId} ${chapter}:${from}-${to} 找不到`);
    for (const v of verses) {
      if (!String(v.zh_cuv ?? '').trim() || !String(v.en_bsb ?? '').trim())
        throw new Error(`今日经文 ${bookId} ${chapter}:${v.verse} 在和合本或 BSB 里是空的`);
    }
    return { bookId, chapter, verses };
  });
}

// 直接运行时才写文件（单元测试只导入上面的函数）
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = buildDailyVerses();
  writeJson(`${DATA_DIR}/daily-verses.json`, data);
  console.log(`✓ 写入 ${DATA_DIR}/daily-verses.json（${data.length} 段经文）`);
}
