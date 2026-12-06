/**
 * 导入 AI 生成的解经 JSON：自动去掉多余文字/代码块标记，补上元数据，校验后保存为草稿。
 *
 *   pbpaste | npm run -s commentary:import -- john:3 --model ChatGPT       # 从剪贴板导入（macOS）
 *   npm run -s commentary:import -- john:3 --file out.json --model Copilot  # 从文件导入
 *
 * 选项:
 *   --model <名字>        记录是哪个 AI 生成的（显示在 generatedBy.model）
 *   --force               覆盖已有的草稿
 *   --overwrite-reviewed  连已审核的也覆盖（慎用）
 *
 * 校验不通过时不会保存，并会打印一段可以直接贴回给 AI 的修改要求。
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import {
  type CommentaryFile,
  CommentaryContent,
  commentaryPath,
  getBook,
  guidelinesHash,
  readCommentary,
  resolveTargets,
  validateCommentary,
  writeCommentaryIndex,
  writeJson,
} from './lib/commentary.ts';

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: 'string' },
    model: { type: 'string', default: 'unknown' },
    force: { type: 'boolean', default: false },
    'overwrite-reviewed': { type: 'boolean', default: false },
  },
});

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

/** 从 AI 的回复里取出 JSON：去掉 ```json 代码块和前后的说明文字 */
function extractJson(raw: string): unknown {
  const text = raw.replace(/^﻿/, '');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) fail('输入里没有找到 JSON 对象');
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (e) {
    fail(`JSON 格式错误：${(e as Error).message}\n  常见原因：字符串里有未转义的英文双引号，请让 AI 改用「」。`);
  }
}

// 对手动/网页生成的内容宽容一点：verseNotes 可以省略
const Importable = CommentaryContent.extend({
  verseNotes: CommentaryContent.shape.verseNotes.default([]),
});

let refs: ReturnType<typeof resolveTargets>;
try {
  refs = resolveTargets(positionals);
} catch (e) {
  fail((e as Error).message);
}
if (refs.length !== 1) fail('请指定一章，例如: pbpaste | npm run -s commentary:import -- john:3 --model ChatGPT');
const ref = refs[0];
const name = `${getBook(ref.bookId).nameZh} ${ref.chapter}`;

const existing = readCommentary(ref.bookId, ref.chapter);
if (existing?.status === 'reviewed' && !opts['overwrite-reviewed']) fail(`${name} 已审核，不覆盖（确需覆盖请加 --overwrite-reviewed）`);
if (existing && existing.status !== 'reviewed' && !opts.force && !opts['overwrite-reviewed'])
  fail(`${name} 已有草稿，加 --force 覆盖`);

const raw = opts.file ? readFileSync(opts.file, 'utf-8') : readFileSync(0, 'utf-8');
if (!raw.trim()) fail('没有读到任何内容（用 --file 指定文件，或通过管道输入）');

const parsed = Importable.safeParse(extractJson(raw));
if (!parsed.success) {
  const issues = parsed.error.issues.slice(0, 15).map((i) => `- ${i.path.join('.') || '(根)'}：${i.message}`);
  console.error(`✗ ${name} 的 JSON 结构不符合要求：\n${issues.join('\n')}`);
  console.error(`\n可以把下面这段话贴回给 AI：\n\n你输出的 JSON 结构有问题，请修正后重新输出完整的 JSON（只输出 JSON）：\n${issues.join('\n')}`);
  process.exit(1);
}

const file: CommentaryFile = {
  bookId: ref.bookId,
  chapter: ref.chapter,
  status: 'draft',
  generatedBy: { model: opts.model, date: new Date().toLocaleDateString('sv-SE'), guidelines: guidelinesHash() },
  ...(parsed.data as z.infer<typeof Importable>),
};

const { errors, warnings } = validateCommentary(file, ref);
if (errors.length) {
  console.error(`✗ ${name} 校验未通过，未保存：`);
  errors.forEach((e) => console.error(`  ✗ ${e}`));
  console.error(
    `\n可以把下面这段话贴回给 AI：\n\n你的解经有以下问题，请逐条修正后重新输出完整的 JSON（只输出 JSON）：\n${errors.map((e) => `- ${e}`).join('\n')}`,
  );
  process.exit(1);
}

writeJson(commentaryPath(ref.bookId, ref.chapter), file);
writeCommentaryIndex();
console.log(`✓ 已保存 ${name} → ${commentaryPath(ref.bookId, ref.chapter)}（草稿）`);
warnings.forEach((w) => console.log(`  ! ${w}`));
