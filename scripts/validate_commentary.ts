/**
 * 校验所有解经文件，并汇报审核进度。
 *
 *   npm run commentary:validate            # 校验全部
 *   npm run commentary:validate -- john    # 只校验约翰福音（目标写法同生成脚本）
 *   npm run commentary:validate -- --quiet # 只显示错误，不显示提示
 *
 * 检查内容：数据结构、节号是否存在、引用的「书卷 章:节」是否存在、id 重复、空字段、
 * 中英文是否放错、数量和长度是否在建议范围内。有错误时退出码为 1。
 * 同时会更新 public/data/commentaries/index.json。
 */
import { parseArgs } from 'node:util';
import {
  type CommentaryFile,
  PRESETS,
  getBook,
  listCommentaryFiles,
  listStrayCommentaryFiles,
  loadBooks,
  readJson,
  resolveTargets,
  validateCommentary,
  writeCommentaryIndex,
} from './lib/commentary.ts';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: { quiet: { type: 'boolean', default: false } },
});

let only: Set<string> | null = null;
try {
  only = positionals.length ? new Set(resolveTargets(positionals).map((r) => `${r.bookId}_${r.chapter}`)) : null;
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}
const files = listCommentaryFiles().filter((f) => !only || only.has(`${f.bookId}_${f.chapter}`));

let errorCount = 0;
let warningCount = 0;

if (!only) {
  for (const name of listStrayCommentaryFiles()) {
    console.log(`✗ ${name}：文件名应为 <书卷id>_<章>.json（书卷 id 见 public/data/books.json），网站不会读取这个文件`);
    errorCount++;
  }
}
const statusCount = { draft: 0, reviewed: 0 };

for (const f of files) {
  let data: unknown;
  try {
    data = readJson(f.path);
  } catch (e) {
    console.log(`✗ ${f.path}: JSON 格式错误 ${(e as Error).message}`);
    errorCount++;
    continue;
  }
  const { errors, warnings } = validateCommentary(data, f);
  const status = (data as CommentaryFile).status;
  if (status === 'draft' || status === 'reviewed') statusCount[status]++;
  errorCount += errors.length;
  warningCount += warnings.length;
  const shown = opts.quiet ? [] : warnings;
  if (!errors.length && !shown.length) continue;
  console.log(`${errors.length ? '✗' : '!'} ${getBook(f.bookId).nameZh} ${f.chapter}  (${f.path})`);
  errors.forEach((e) => console.log(`    ✗ ${e}`));
  shown.forEach((w) => console.log(`    ! ${w}`));
}

writeCommentaryIndex();

// 进度汇总
const totalChapters = loadBooks().reduce((n, b) => n + b.totalChapters, 0);
const done = new Map<string, number>();
for (const f of listCommentaryFiles()) done.set(f.bookId, (done.get(f.bookId) ?? 0) + 1);
const groupLine = (name: string, ids: string[]) => {
  const total = ids.reduce((n, id) => n + getBook(id).totalChapters, 0);
  const have = ids.reduce((n, id) => n + (done.get(id) ?? 0), 0);
  return `  ${name.padEnd(8)} ${String(have).padStart(4)} / ${total}`;
};

console.log(`\n校验了 ${files.length} 个文件：${errorCount} 个错误，${warningCount} 条提示。`);
console.log(`审核状态：已审核 ${statusCount.reviewed}，草稿 ${statusCount.draft}。`);
console.log(`全本覆盖：${listCommentaryFiles().length} / ${totalChapters} 章`);
for (const [name, ids] of Object.entries(PRESETS)) console.log(groupLine(name, ids));

process.exit(errorCount ? 1 : 0);
