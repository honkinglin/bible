/**
 * 查看还有哪些章节没有解经（按优先级排列），或哪些草稿还没审核。
 *
 *   npm run -s commentary:todo                    # 按优先级列出所有缺解经的章节
 *   npm run -s commentary:todo -- gospels         # 只看四福音（目标写法同其他命令：john、pauline、nt……）
 *   npm run -s commentary:todo -- --next 5        # 只输出接下来该写的 5 章，例如 "john:2 john:3 ..."
 *   npm run -s commentary:todo -- --drafts        # 列出已生成、还没审核的草稿
 *
 * 优先级：四福音 → 诗篇、箴言 → 保罗书信 → 创世记、出埃及记 → 其余书卷（按圣经顺序）。
 */
import { parseArgs } from 'node:util';
import {
  type BookMeta,
  type ChapterRef,
  type CommentaryFile,
  PRESETS,
  listCommentaryFiles,
  loadBooks,
  readJson,
  resolveTargets,
} from './lib/commentary.ts';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    next: { type: 'string' },
    drafts: { type: 'boolean', default: false },
  },
});

const GROUPS: { name: string; ids: string[] }[] = [
  { name: '四福音', ids: PRESETS.gospels },
  { name: '诗篇、箴言', ids: PRESETS.wisdom },
  { name: '保罗书信', ids: PRESETS.pauline },
  { name: '创世记、出埃及记', ids: PRESETS.torah },
];
const prioritized = new Set(GROUPS.flatMap((g) => g.ids));
GROUPS.push({ name: '其余书卷', ids: loadBooks().filter((b) => !prioritized.has(b.id)).map((b) => b.id) });

let scope: Set<string>;
try {
  scope = new Set(resolveTargets(positionals.length ? positionals : ['all']).map((r) => `${r.bookId}_${r.chapter}`));
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}

// 现有解经的状态
const status = new Map<string, CommentaryFile['status']>();
for (const f of listCommentaryFiles()) {
  try {
    status.set(`${f.bookId}_${f.chapter}`, readJson<CommentaryFile>(f.path).status ?? 'draft');
  } catch {
    status.set(`${f.bookId}_${f.chapter}`, 'draft');
  }
}

const books = new Map(loadBooks().map((b) => [b.id, b]));

/** 某卷书中，在范围内、并满足条件的章节 */
function chaptersOf(book: BookMeta, keep: (key: string) => boolean): number[] {
  const out: number[] = [];
  for (let c = 1; c <= book.totalChapters; c++) {
    const key = `${book.id}_${c}`;
    if (scope.has(key) && keep(key)) out.push(c);
  }
  return out;
}

/** [2,3,4,7,9,10] → "john:2-4 john:7 john:9-10" */
function compact(bookId: string, chapters: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < chapters.length; i++) {
    let j = i;
    while (j + 1 < chapters.length && chapters[j + 1] === chapters[j] + 1) j++;
    parts.push(i === j ? `${bookId}:${chapters[i]}` : `${bookId}:${chapters[i]}-${chapters[j]}`);
    i = j;
  }
  return parts.join(' ');
}

const keep = opts.drafts ? (key: string) => status.get(key) === 'draft' : (key: string) => !status.has(key);

// --next N：只输出接下来的 N 章，方便脚本或 Copilot 使用
if (opts.next !== undefined) {
  const n = Number(opts.next);
  if (!Number.isInteger(n) || n < 1) {
    console.error('✗ --next 需要一个正整数，例如 --next 5');
    process.exit(1);
  }
  const picked: ChapterRef[] = [];
  outer: for (const g of GROUPS)
    for (const id of g.ids)
      for (const c of chaptersOf(books.get(id)!, keep)) {
        picked.push({ bookId: id, chapter: c });
        if (picked.length >= n) break outer;
      }
  console.log(picked.length ? picked.map((r) => `${r.bookId}:${r.chapter}`).join(' ') : '（没有了，全部完成！）');
  process.exit(0);
}

// 完整列表
let total = 0;
let inScope = 0;
for (const g of GROUPS) {
  const lines: string[] = [];
  let groupMissing = 0;
  for (const id of g.ids) {
    const book = books.get(id)!;
    const chapters = chaptersOf(book, keep);
    const bookInScope = chaptersOf(book, () => true).length;
    inScope += bookInScope;
    if (!chapters.length) continue;
    groupMissing += chapters.length;
    const count = opts.drafts ? `${chapters.length} 章待审核` : `缺 ${chapters.length}/${bookInScope} 章`;
    lines.push(`  ${book.nameZh}（${count}）：${compact(id, chapters)}`);
  }
  if (!lines.length) continue;
  total += groupMissing;
  console.log(`\n【${g.name}】${opts.drafts ? `${groupMissing} 章待审核` : `还缺 ${groupMissing} 章`}`);
  lines.forEach((l) => console.log(l));
}

if (opts.drafts) {
  console.log(total ? `\n共 ${total} 章草稿待审核。审核后运行: npm run commentary:review -- <章节> --by 你的名字` : '\n没有待审核的草稿。');
} else {
  const done = inScope - total;
  console.log(
    total
      ? `\n范围内共 ${inScope} 章，已有解经 ${done} 章，还缺 ${total} 章。\n接下来该写: ${execNextHint()}`
      : `\n范围内 ${inScope} 章全部都有解经了！`,
  );
}

function execNextHint(): string {
  for (const g of GROUPS)
    for (const id of g.ids) {
      const chapters = chaptersOf(books.get(id)!, keep);
      if (chapters.length) return `${id}:${chapters[0]}（或运行 npm run -s commentary:todo -- --next 5）`;
    }
  return '';
}
