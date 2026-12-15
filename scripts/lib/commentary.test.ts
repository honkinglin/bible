import { describe, expect, it } from 'vitest';
import {
  CommentaryFile,
  buildChapterPrompt,
  checkScriptureRefs,
  listCommentaryFiles,
  listStrayCommentaryFiles,
  readCommentary,
  resolveTargets,
  validateCommentary,
} from './commentary.ts';
import { readFileSync } from 'node:fs';
import { DAILY_VERSES, buildDailyVerses } from '../daily_verses.ts';

const keys = (refs: { bookId: string; chapter: number }[]) => refs.map((r) => `${r.bookId}:${r.chapter}`);

describe('resolveTargets', () => {
  it('expands a book, a chapter and a range', () => {
    expect(resolveTargets(['jude'])).toHaveLength(1);
    expect(keys(resolveTargets(['john:3']))).toEqual(['john:3']);
    expect(keys(resolveTargets(['John:1-3']))).toEqual(['john:1', 'john:2', 'john:3']);
  });

  it('clips a range to the last chapter', () => {
    expect(keys(resolveTargets(['jude:1-5']))).toEqual(['jude:1']);
  });

  it('expands presets, testaments and all', () => {
    expect(resolveTargets(['gospels'])).toHaveLength(89);
    expect(resolveTargets(['nt'])).toHaveLength(260);
    expect(resolveTargets(['ot'])).toHaveLength(929);
    expect(resolveTargets(['all'])).toHaveLength(1189);
  });

  it('drops duplicates, keeping the first order', () => {
    expect(keys(resolveTargets(['john:2', 'john:1-2']))).toEqual(['john:2', 'john:1']);
  });

  it('rejects unknown books, bad syntax and chapters past the end', () => {
    expect(() => resolveTargets(['jhon'])).toThrow(/未知书卷/);
    expect(() => resolveTargets(['john 3'])).toThrow(/无法识别/);
    expect(() => resolveTargets(['jude:2'])).toThrow(/只有 1 章/);
  });
});

describe('checkScriptureRefs', () => {
  it('accepts references that exist', () => {
    expect(checkScriptureRefs('参看约翰福音 3:16 和 罗马书 8：28–30。', 'zh')).toEqual([]);
    expect(checkScriptureRefs('See John 3:16 and Romans 8:28-30.', 'en')).toEqual([]);
  });

  it('flags a chapter or verse that does not exist', () => {
    expect(checkScriptureRefs('约翰福音 22:1', 'zh')[0]).toMatch(/只有 21 章/);
    expect(checkScriptureRefs('John 3:37', 'en')[0]).toMatch(/3 章只有 36 节/);
    expect(checkScriptureRefs('Jude 1:20-30', 'en')).toHaveLength(1);
  });

  it('attributes numbered books correctly', () => {
    // 约翰福音有 21 章、约翰一书只有 5 章：6:1 只在被认成约翰一书时才报错
    expect(checkScriptureRefs('约翰一书 6:1', 'zh')[0]).toMatch(/约翰一书只有 5 章/);
    expect(checkScriptureRefs('1 John 6:1', 'en')[0]).toMatch(/约翰一书只有 5 章/);
  });

  it('ignores chapter-only references and plain numbers', () => {
    expect(checkScriptureRefs('约翰福音 99 章，第 3:00 点', 'zh')).toEqual([]);
  });
});

const sample = () => structuredClone(readCommentary('john', 3)!);

describe('validateCommentary', () => {
  it('passes a real chapter without errors', () => {
    expect(validateCommentary(sample(), { bookId: 'john', chapter: 3 }).errors).toEqual([]);
  });

  it('reports structural errors from the schema', () => {
    const { qaList: _, ...rest } = sample();
    expect(validateCommentary(rest).errors[0]).toMatch(/结构错误 qaList/);
  });

  it('reports a file-name mismatch', () => {
    expect(validateCommentary(sample(), { bookId: 'john', chapter: 4 }).errors[0]).toMatch(/不一致/);
  });

  it('reports unknown books and chapters past the end', () => {
    expect(validateCommentary({ ...sample(), bookId: 'nope' }).errors[0]).toMatch(/未知书卷/);
    expect(validateCommentary({ ...sample(), chapter: 22 }).errors[0]).toMatch(/只有 21 章/);
  });

  it('reports verse numbers that are not in the chapter', () => {
    const c = sample();
    c.qaList[0].relatedVerses = [99];
    c.keyHighlights[0].verses = [];
    c.verseNotes![0].verse = 0;
    const { errors } = validateCommentary(c);
    expect(errors).toContainEqual(expect.stringMatching(/问答 q1 的节号 99 不在本章/));
    expect(errors).toContainEqual(expect.stringMatching(/亮点 h1 没有节号/));
    expect(errors).toContainEqual(expect.stringMatching(/字词注释 #1 的节号 0/));
  });

  it('reports duplicate ids and empty strings', () => {
    const c = sample();
    c.qaList[1].id = c.qaList[0].id;
    c.lifeTakeaway.en = '  ';
    const { errors } = validateCommentary(c);
    expect(errors).toContainEqual(expect.stringMatching(/问答 id 重复/));
    expect(errors).toContain('lifeTakeaway.en 为空');
  });

  it('reports bad scripture references inside the text', () => {
    const c = sample();
    c.funOverview.en += ' Compare John 30:1.';
    expect(validateCommentary(c).errors).toContainEqual(expect.stringMatching(/^funOverview\.en 引用「John 30:1」/));
  });

  it('warns about counts, languages and overview length', () => {
    const c = sample();
    c.qaList = c.qaList.slice(0, 2);
    c.funOverview.zh = 'Too short and not Chinese';
    c.lifeTakeaway.en += ' 中文';
    const { errors, warnings } = validateCommentary(c);
    expect(errors).toEqual([]);
    expect(warnings).toContainEqual(expect.stringMatching(/问答有 2 个/));
    expect(warnings).toContain('funOverview.zh 看起来不是中文');
    expect(warnings).toContain('lifeTakeaway.en 的英文里夹有中文');
    expect(warnings).toContainEqual(expect.stringMatching(/一分钟导读中文 \d+ 字/));
  });

  it('allows Chinese quote marks in English text', () => {
    const c = sample();
    c.lifeTakeaway.en += ' 「」';
    expect(validateCommentary(c).warnings).not.toContain('lifeTakeaway.en 的英文里夹有中文');
  });
});

describe('commentary files on disk', () => {
  it('has no stray or misnamed files', () => {
    expect(listStrayCommentaryFiles()).toEqual([]);
  });

  it('lists files in canonical book order', () => {
    const files = listCommentaryFiles();
    expect(files[0]).toMatchObject({ bookId: 'genesis', chapter: 1 });
    expect(files.at(-1)).toMatchObject({ bookId: 'revelation', chapter: 22 });
  });

  it('every file matches the schema', () => {
    const bad = listCommentaryFiles().filter((f) => !CommentaryFile.safeParse(readCommentary(f.bookId, f.chapter)).success);
    expect(bad).toEqual([]);
  });
});

describe('buildChapterPrompt', () => {
  it('includes every verse with both translations and marks missing ones', () => {
    const prompt = buildChapterPrompt({ bookId: 'acts', chapter: 8 });
    expect(prompt).toContain('使徒行传 第 8 章（Acts 8）');
    expect(prompt).toContain('本章共 40 节（节号 1–40）');
    expect(prompt).toMatch(/37\n {2}和合本: （和合本无此节）\n {2}BSB: \(not in BSB\)/);
  });
});

describe('daily verses', () => {
  it('public/data/daily-verses.json is up to date (run npm run data:daily)', () => {
    expect(JSON.parse(readFileSync('public/data/daily-verses.json', 'utf-8'))).toEqual(buildDailyVerses());
  });

  it('has no duplicates and avoids psalm titles', () => {
    const keys = DAILY_VERSES.map(([b, c, v]) => `${b} ${c}:${v}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(DAILY_VERSES.filter(([b, , v]) => b === 'psalms' && v === 1)).toEqual([]);
  });

  it('keeps each entry short', () => {
    for (const [, , from, to = from] of DAILY_VERSES) expect(to - from).toBeLessThanOrEqual(2);
  });
});
