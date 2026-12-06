/**
 * 解经数据的共用模块：数据结构（zod）、经文读取、引用校验。
 * 被 generate_commentary.ts / validate_commentary.ts / review_commentary.ts 共用。
 * 前端对应的类型在 src/types/commentary.ts，改结构时两边一起改。
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';

export const DATA_DIR = 'public/data';
export const COMMENTARY_DIR = `${DATA_DIR}/commentaries`;
export const GUIDELINES_PATH = 'docs/commentary-guidelines.md';

// ---------------------------------------------------------------------------
// 数据结构
// ---------------------------------------------------------------------------

const Localized = z.object({
  zh: z.string().describe('简体中文'),
  en: z.string().describe('English'),
});

/** AI 需要输出的部分（不含 bookId / chapter / status 等元数据） */
export const CommentaryContent = z.object({
  title: Localized,
  subtitle: Localized,
  readingTime: z.string().describe('例如 "4 min"'),
  funOverview: Localized,
  qaList: z.array(
    z.object({
      id: z.string().describe('q1, q2, ...'),
      question: Localized,
      answer: Localized,
      relatedVerses: z.array(z.number().int()).describe('本章内相关的节号'),
      tag: Localized,
    }),
  ),
  keyHighlights: z.array(
    z.object({
      id: z.string().describe('h1, h2, ...'),
      verses: z.array(z.number().int()).describe('本章内的节号'),
      title: Localized,
      note: Localized,
      badge: Localized,
    }),
  ),
  verseNotes: z.array(
    z.object({
      verse: z.number().int(),
      word: z.string().describe('和合本中的写法'),
      note: Localized,
    }),
  ),
  lifeTakeaway: Localized,
});
export type CommentaryContent = z.infer<typeof CommentaryContent>;

export const CommentaryStatus = z.enum(['draft', 'reviewed']);

/** 存到 public/data/commentaries/<bookId>_<chapter>.json 的完整文件 */
export const CommentaryFile = CommentaryContent.extend({
  bookId: z.string(),
  chapter: z.number().int().positive(),
  status: CommentaryStatus,
  generatedBy: z
    .object({
      model: z.string(),
      date: z.string(),
      guidelines: z.string().describe('生成时解经原则文档的哈希，便于追溯'),
    })
    .optional(),
  review: z
    .object({
      by: z.string(),
      at: z.string(),
      note: z.string().optional(),
    })
    .optional(),
  // 手写的早期样例可能缺这几项
  subtitle: Localized.optional(),
  readingTime: z.string().optional(),
  verseNotes: CommentaryContent.shape.verseNotes.optional(),
});
export type CommentaryFile = z.infer<typeof CommentaryFile>;

// ---------------------------------------------------------------------------
// 书卷与经文
// ---------------------------------------------------------------------------

export interface BookMeta {
  id: string;
  order: number;
  nameZh: string;
  shortZh: string;
  nameEn: string;
  shortEn: string;
  testament: 'OT' | 'NT';
  categoryZh: string;
  categoryEn: string;
  totalChapters: number;
}

export interface Verse {
  verse: number;
  [translationId: string]: string | number;
}

export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf-8')) as T;
}

export function writeJson(path: string, data: unknown) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

let booksCache: BookMeta[] | null = null;
export function loadBooks(): BookMeta[] {
  booksCache ??= readJson<BookMeta[]>(`${DATA_DIR}/books.json`);
  return booksCache;
}

export function getBook(bookId: string): BookMeta {
  const book = loadBooks().find((b) => b.id === bookId);
  if (!book) throw new Error(`未知书卷: ${bookId}（可用 id 见 public/data/books.json）`);
  return book;
}

const chapterCache = new Map<string, Verse[][]>();
/** 返回某卷书每章的经文数组（下标 0 = 第 1 章） */
export function loadBookVerses(bookId: string): Verse[][] {
  let chapters = chapterCache.get(bookId);
  if (!chapters) {
    const data = readJson<{ chapters: { chapter: number; verses: Verse[] }[] }>(`${DATA_DIR}/bible/${bookId}.json`);
    chapters = data.chapters.map((c) => c.verses);
    chapterCache.set(bookId, chapters);
  }
  return chapters;
}

export function verseNumbers(bookId: string, chapter: number): Set<number> {
  return new Set((loadBookVerses(bookId)[chapter - 1] ?? []).map((v) => v.verse));
}

export function commentaryPath(bookId: string, chapter: number) {
  return `${COMMENTARY_DIR}/${bookId}_${chapter}.json`;
}

export function readCommentary(bookId: string, chapter: number): CommentaryFile | null {
  const path = commentaryPath(bookId, chapter);
  return existsSync(path) ? readJson<CommentaryFile>(path) : null;
}

export function listCommentaryFiles(): { bookId: string; chapter: number; path: string }[] {
  if (!existsSync(COMMENTARY_DIR)) return [];
  const order = new Map(loadBooks().map((b) => [b.id, b.order]));
  return readdirSync(COMMENTARY_DIR)
    .map((name) => name.match(/^([a-z0-9]+)_(\d+)\.json$/))
    .filter((m): m is RegExpMatchArray => !!m && order.has(m[1]))
    .map((m) => ({ bookId: m[1], chapter: Number(m[2]), path: `${COMMENTARY_DIR}/${m[0]}` }))
    .sort((a, b) => order.get(a.bookId)! - order.get(b.bookId)! || a.chapter - b.chapter);
}

/** 解经目录里命名不规范、或书卷 id 不存在的文件（网站读不到它们，多半是写错了） */
export function listStrayCommentaryFiles(): string[] {
  if (!existsSync(COMMENTARY_DIR)) return [];
  const ids = new Set(loadBooks().map((b) => b.id));
  return readdirSync(COMMENTARY_DIR).filter((name) => {
    if (name === 'index.json' || name.startsWith('.')) return false;
    const m = name.match(/^([a-z0-9]+)_(\d+)\.json$/);
    return !m || !ids.has(m[1]);
  });
}

/** 解经原则全文（去掉开头写给维护者的 > 引用说明，那部分不需要发给 AI） */
export function guidelinesText(): string {
  return readFileSync(GUIDELINES_PATH, 'utf-8')
    .split('\n')
    .filter((line) => !line.startsWith('>'))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

export function guidelinesHash(): string {
  return createHash('sha256').update(guidelinesText()).digest('hex').slice(0, 10);
}

// ---------------------------------------------------------------------------
// 选择要处理的章节：john / john:3 / john:1-5 / gospels / all ...
// ---------------------------------------------------------------------------

/** 按第二阶段计划的优先级分组 */
export const PRESETS: Record<string, string[]> = {
  gospels: ['matthew', 'mark', 'luke', 'john'],
  wisdom: ['psalms', 'proverbs'],
  pauline: [
    'romans', '1corinthians', '2corinthians', 'galatians', 'ephesians', 'philippians', 'colossians',
    '1thessalonians', '2thessalonians', '1timothy', '2timothy', 'titus', 'philemon',
  ],
  torah: ['genesis', 'exodus'],
};

export interface ChapterRef {
  bookId: string;
  chapter: number;
}

export function resolveTargets(targets: string[]): ChapterRef[] {
  const books = loadBooks();
  const out: ChapterRef[] = [];
  const add = (book: BookMeta, from = 1, to = book.totalChapters) => {
    if (from > book.totalChapters) throw new Error(`${book.nameZh}只有 ${book.totalChapters} 章（目标: ${book.id}:${from}）`);
    for (let c = Math.max(1, from); c <= Math.min(to, book.totalChapters); c++) out.push({ bookId: book.id, chapter: c });
  };
  for (const raw of targets) {
    const target = raw.toLowerCase();
    if (target === 'all') books.forEach((b) => add(b));
    else if (target === 'ot' || target === 'nt') books.filter((b) => b.testament === target.toUpperCase()).forEach((b) => add(b));
    else if (PRESETS[target]) PRESETS[target].forEach((id) => add(getBook(id)));
    else {
      const m = target.match(/^([a-z0-9]+)(?::(\d+)(?:-(\d+))?)?$/);
      if (!m) throw new Error(`无法识别的目标: ${raw}（示例: john, john:3, john:1-5, gospels, all）`);
      const book = getBook(m[1]);
      if (m[2]) add(book, Number(m[2]), Number(m[3] ?? m[2]));
      else add(book);
    }
  }
  const seen = new Set<string>();
  return out.filter((r) => {
    const key = `${r.bookId}_${r.chapter}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
}

// ---------------------------------------------------------------------------
// 校验
// ---------------------------------------------------------------------------

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

let refPatterns: { zh: RegExp; en: RegExp; byName: Map<string, BookMeta> } | null = null;
function getRefPatterns() {
  if (refPatterns) return refPatterns;
  const byName = new Map<string, BookMeta>();
  for (const b of loadBooks()) {
    byName.set(b.nameZh, b);
    byName.set(b.nameEn.toLowerCase(), b);
  }
  // 名字长的优先匹配（"约翰一书"先于"约翰"）
  const zhNames = loadBooks().map((b) => b.nameZh).sort((a, b) => b.length - a.length).map(escapeRegExp);
  const enNames = loadBooks().map((b) => b.nameEn).sort((a, b) => b.length - a.length).map(escapeRegExp);
  refPatterns = {
    zh: new RegExp(`(${zhNames.join('|')})\\s*(\\d+)\\s*[:：]\\s*(\\d+)(?:\\s*[-–—~～]\\s*(\\d+))?`, 'g'),
    en: new RegExp(`\\b(${enNames.join('|')})\\s+(\\d+):(\\d+)(?:\\s*[-–]\\s*(\\d+))?`, 'g'),
    byName,
  };
  return refPatterns;
}

/** 检查文中引用的「书卷 章:节」是否真实存在 */
export function checkScriptureRefs(text: string, lang: 'zh' | 'en'): string[] {
  const { zh, en, byName } = getRefPatterns();
  const pattern = lang === 'zh' ? zh : en;
  const problems: string[] = [];
  for (const m of text.matchAll(pattern)) {
    const book = byName.get(lang === 'zh' ? m[1] : m[1].toLowerCase());
    if (!book) continue;
    const ch = Number(m[2]);
    const verses = [Number(m[3]), ...(m[4] ? [Number(m[4])] : [])];
    if (ch < 1 || ch > book.totalChapters) {
      problems.push(`引用「${m[0]}」：${book.nameZh}只有 ${book.totalChapters} 章`);
      continue;
    }
    const valid = verseNumbers(book.id, ch);
    const max = Math.max(...valid);
    for (const v of verses) {
      if (!valid.has(v)) problems.push(`引用「${m[0]}」：${book.nameZh} ${ch} 章只有 ${max} 节`);
    }
  }
  return problems;
}

/** 收集一个对象里所有的字符串（用于空值检查和引用扫描） */
function collectStrings(value: unknown, path: string, out: { path: string; text: string }[]) {
  if (typeof value === 'string') out.push({ path, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => collectStrings(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) collectStrings(v, path ? `${path}.${k}` : k, out);
}

const CJK = /[一-鿿]/;

export function validateCommentary(data: unknown, expected?: ChapterRef): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parsed = CommentaryFile.safeParse(data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 10)) errors.push(`结构错误 ${issue.path.join('.')}: ${issue.message}`);
    return { errors, warnings };
  }
  const c = parsed.data;

  if (expected && (c.bookId !== expected.bookId || c.chapter !== expected.chapter)) {
    errors.push(`bookId/chapter (${c.bookId} ${c.chapter}) 与文件名 (${expected.bookId} ${expected.chapter}) 不一致`);
  }
  let book: BookMeta;
  try {
    book = getBook(c.bookId);
  } catch (e) {
    errors.push((e as Error).message);
    return { errors, warnings };
  }
  if (c.chapter > book.totalChapters) {
    errors.push(`${book.nameZh}只有 ${book.totalChapters} 章`);
    return { errors, warnings };
  }

  const valid = verseNumbers(c.bookId, c.chapter);
  const checkVerses = (where: string, nums: number[]) => {
    const bad = nums.filter((n) => !valid.has(n));
    if (bad.length) errors.push(`${where} 的节号 ${bad.join(', ')} 不在本章（本章共 ${Math.max(...valid)} 节）`);
  };
  c.qaList.forEach((q) => {
    checkVerses(`问答 ${q.id}`, q.relatedVerses ?? []);
    if (!q.relatedVerses?.length) warnings.push(`问答 ${q.id} 没有关联经文`);
  });
  c.keyHighlights.forEach((h) => {
    checkVerses(`亮点 ${h.id}`, h.verses);
    if (!h.verses.length) errors.push(`亮点 ${h.id} 没有节号`);
  });
  c.verseNotes?.forEach((n, i) => checkVerses(`字词注释 #${i + 1}`, [n.verse]));

  const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
  const qaDupes = dupes(c.qaList.map((q) => q.id));
  const hlDupes = dupes(c.keyHighlights.map((h) => h.id));
  if (qaDupes.length) errors.push(`问答 id 重复: ${qaDupes.join(', ')}`);
  if (hlDupes.length) errors.push(`亮点 id 重复: ${hlDupes.join(', ')}`);

  if (c.qaList.length < 3 || c.qaList.length > 5) warnings.push(`问答有 ${c.qaList.length} 个（建议 3–5 个）`);
  if (c.keyHighlights.length < 2 || c.keyHighlights.length > 4)
    warnings.push(`亮点有 ${c.keyHighlights.length} 个（建议 2–4 个）`);

  const strings: { path: string; text: string }[] = [];
  collectStrings(c, '', strings);
  for (const { path, text } of strings) {
    if (/^(review|generatedBy)/.test(path)) continue;
    if (!text.trim()) errors.push(`${path} 为空`);
    const lang = path.endsWith('.zh') ? 'zh' : path.endsWith('.en') ? 'en' : null;
    if (!lang) continue;
    if (lang === 'zh' && text.trim() && !CJK.test(text)) warnings.push(`${path} 看起来不是中文`);
    if (lang === 'en' && CJK.test(text.replace(/[「」『』（）]/g, ''))) warnings.push(`${path} 的英文里夹有中文`);
    for (const p of checkScriptureRefs(text, lang)) errors.push(`${path} ${p}`);
  }

  const overview = c.funOverview.zh.length;
  if (overview < 100 || overview > 400) warnings.push(`一分钟导读中文 ${overview} 字（建议 150–260 字）`);

  if (!c.status) errors.push('缺少 status');
  return { errors, warnings };
}

/** 生成 public/data/commentaries/index.json：{ "john_3": "draft", ... }，前端用来标记哪些章有解经 */
export function writeCommentaryIndex() {
  const index: Record<string, string> = {};
  for (const f of listCommentaryFiles()) {
    try {
      index[`${f.bookId}_${f.chapter}`] = readJson<CommentaryFile>(f.path).status ?? 'draft';
    } catch {
      // 损坏的文件由 validate 报告
    }
  }
  writeJson(`${COMMENTARY_DIR}/index.json`, index);
  return index;
}

// ---------------------------------------------------------------------------
// 提示词（API 生成脚本、prompt 工具、Copilot 共用，保证每次给 AI 的要求一致）
// ---------------------------------------------------------------------------

/** 本章经文 + 任务说明 */
export function buildChapterPrompt({ bookId, chapter }: ChapterRef, rulesWhere = '系统提示中'): string {
  const book = getBook(bookId);
  const verses = loadBookVerses(bookId)[chapter - 1];
  const lines = verses.map((v) => {
    const zh = String(v.zh_cuv ?? '').trim() || '（和合本无此节）';
    const en = String(v.en_bsb ?? '').trim() || '(not in BSB)';
    return `${v.verse}\n  和合本: ${zh}\n  BSB: ${en}`;
  });
  const testament = book.testament === 'OT' ? '旧约' : '新约';
  return [
    `请为下面这一章经文撰写解经：${book.nameZh} 第 ${chapter} 章（${book.nameEn} ${chapter}）。`,
    `这卷书属于${testament}「${book.categoryZh}」，全书共 ${book.totalChapters} 章，本章共 ${verses.length} 节（节号 ${verses[0]?.verse}–${verses.at(-1)?.verse}）。`,
    '',
    '<chapter_text>',
    ...lines,
    '</chapter_text>',
    '',
    `请严格遵守${rulesWhere}的解经原则，尤其是准确性要求：节号只能用本章真实存在的节号，引用其他经文要写出准确的书卷和章节。`,
  ].join('\n');
}

/** 输出格式说明：给不支持结构化输出的 AI（网页聊天、Copilot）用 */
export const OUTPUT_FORMAT_SPEC = `## 输出格式

只输出一个 JSON 对象，不要输出任何其他文字、解释或 Markdown 代码块标记。结构如下（尖括号里是说明，请替换成实际内容；数组的条目数按「各字段写法」的要求）：

{
  "title": { "zh": "<书卷名 第 N 章：主题>", "en": "<Book N: Theme>" },
  "subtitle": { "zh": "<一句话>", "en": "<one sentence>" },
  "readingTime": "<如 4 min>",
  "funOverview": { "zh": "<一分钟导读>", "en": "<1-minute overview>" },
  "qaList": [
    {
      "id": "q1",
      "question": { "zh": "<问题>", "en": "<question>" },
      "answer": { "zh": "<回答>", "en": "<answer>" },
      "relatedVerses": [<本章节号>, ...],
      "tag": { "zh": "<2–4 字>", "en": "<tag>" }
    }
  ],
  "keyHighlights": [
    {
      "id": "h1",
      "verses": [<本章节号>, ...],
      "title": { "zh": "<小标题>", "en": "<title>" },
      "note": { "zh": "<为什么重要>", "en": "<why it matters>" },
      "badge": { "zh": "<2–4 字>", "en": "<badge>" }
    }
  ],
  "verseNotes": [
    { "verse": <本章节号>, "word": "<和合本中的词>", "note": { "zh": "<注释>", "en": "<note>" } }
  ],
  "lifeTakeaway": { "zh": "<生活应用>", "en": "<takeaway>" }
}

注意：JSON 字符串里如需引号，中文请用「」或『』，不要用未转义的英文双引号。`;

/** 一份可以直接复制给任何 AI 的完整提示词 */
export function buildStandalonePrompt(ref: ChapterRef): string {
  return [guidelinesText().trim(), '', OUTPUT_FORMAT_SPEC, '', '---', '', buildChapterPrompt(ref, '上面')].join('\n');
}
