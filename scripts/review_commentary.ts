/**
 * 把审核过的解经标记为「已审核」，或撤回为草稿。
 *
 *   npm run commentary:review -- john:3 --by 林弟兄
 *   npm run commentary:review -- john:3 --by 林弟兄 --note "第 5 节问答已改写"
 *   npm run commentary:review -- john:1-5 --by 林弟兄   # 一次标记多章
 *   npm run commentary:review -- john:3 --unreview       # 撤回为草稿
 *
 * 校验有错误的章节不能标记为已审核，请先修正。
 */
import { parseArgs } from 'node:util';
import {
  commentaryPath,
  getBook,
  readCommentary,
  resolveTargets,
  validateCommentary,
  writeCommentaryIndex,
  writeJson,
} from './lib/commentary.ts';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    by: { type: 'string' },
    note: { type: 'string' },
    unreview: { type: 'boolean', default: false },
  },
});

if (!positionals.length || (!opts.unreview && !opts.by)) {
  console.error('用法: npm run commentary:review -- john:3 --by 审核人   （撤回: --unreview）');
  process.exit(1);
}

let changed = 0;
let refs: ReturnType<typeof resolveTargets>;
try {
  refs = resolveTargets(positionals);
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}
for (const ref of refs) {
  const name = `${getBook(ref.bookId).nameZh} ${ref.chapter}`;
  const c = readCommentary(ref.bookId, ref.chapter);
  if (!c) continue;
  if (opts.unreview) {
    c.status = 'draft';
    delete c.review;
  } else {
    const { errors } = validateCommentary(c, ref);
    if (errors.length) {
      console.log(`✗ ${name}：有 ${errors.length} 个校验错误，请先修正（npm run commentary:validate -- ${ref.bookId}:${ref.chapter}）`);
      continue;
    }
    c.status = 'reviewed';
    c.review = { by: opts.by!, at: new Date().toLocaleDateString('sv-SE'), ...(opts.note ? { note: opts.note } : {}) };
  }
  writeJson(commentaryPath(ref.bookId, ref.chapter), c);
  console.log(`✓ ${name} → ${c.status === 'reviewed' ? '已审核' : '草稿'}`);
  changed++;
}

writeCommentaryIndex();
console.log(changed ? `共更新 ${changed} 章。` : '没有找到对应的解经文件。');
