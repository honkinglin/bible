/**
 * 用 Claude 批量生成解经草稿。
 *
 * 用法（在项目根目录运行）:
 *   npm run commentary:generate -- john:3              # 直接生成约翰福音第 3 章
 *   npm run commentary:generate -- john:1-5 --dry-run  # 只列出将要生成的章节
 *   npm run commentary:generate -- gospels --batch     # 提交批处理任务（半价，通常 1 小时内完成）
 *   npm run commentary:generate -- --collect           # 取回所有已完成的批处理结果
 *
 * 目标写法: john / john:3 / john:1-5 / gospels / wisdom / pauline / torah / ot / nt / all
 *
 * 选项:
 *   --force               重新生成已有的草稿（已审核的不会被覆盖）
 *   --overwrite-reviewed  连已审核的也覆盖（慎用）
 *   --model <id>          默认 claude-opus-5-5
 *   --effort <level>      low | medium | high | xhigh | max，默认 high
 *   --concurrency <n>     直接生成时的并发数，默认 2
 *
 * 凭据: 先运行 `ant auth login`，或设置 ANTHROPIC_API_KEY 环境变量。
 * 生成的文件状态为 draft，经人工审核后用 `npm run commentary:review` 标记为 reviewed。
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  type ChapterRef,
  type CommentaryContent as CommentaryContentType,
  type CommentaryFile,
  CommentaryContent,
  buildChapterPrompt,
  commentaryPath,
  getBook,
  guidelinesHash,
  guidelinesText,
  readCommentary,
  readJson,
  resolveTargets,
  validateCommentary,
  writeCommentaryIndex,
  writeJson,
} from './lib/commentary.ts';

const BATCH_STATE_DIR = 'scripts/.batches';
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
type Effort = (typeof EFFORTS)[number];

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'dry-run': { type: 'boolean', default: false },
    batch: { type: 'boolean', default: false },
    collect: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    'overwrite-reviewed': { type: 'boolean', default: false },
    model: { type: 'string', default: 'claude-opus-5-5' },
    effort: { type: 'string', default: 'high' },
    concurrency: { type: 'string', default: '2' },
  },
});

if (!EFFORTS.includes(opts.effort as Effort)) {
  console.error(`--effort 只能是 ${EFFORTS.join(' / ')}`);
  process.exit(1);
}
const effort = opts.effort as Effort;
const model = opts.model;

const outputFormat = zodOutputFormat(CommentaryContent);
const SYSTEM_PROMPT = guidelinesText();
const GUIDELINES_HASH = guidelinesHash();

// ---------------------------------------------------------------------------
// 提示词
// ---------------------------------------------------------------------------

function requestParams(ref: ChapterRef) {
  return {
    model,
    max_tokens: 32000,
    thinking: { type: 'adaptive' as const },
    output_config: { effort, format: { type: outputFormat.type, schema: outputFormat.schema } },
    system: [{ type: 'text' as const, text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' as const } }],
    messages: [{ role: 'user' as const, content: buildChapterPrompt(ref) }],
  };
}

// ---------------------------------------------------------------------------
// 结果处理
// ---------------------------------------------------------------------------

interface Outcome {
  ref: ChapterRef;
  ok: boolean;
  message: string;
}

function label({ bookId, chapter }: ChapterRef) {
  return `${getBook(bookId).nameZh} ${chapter}`;
}

/** 解析模型输出 → 加上元数据 → 校验；返回文件内容与校验结果 */
function buildFile(ref: ChapterRef, text: string, servedBy: string) {
  const content: CommentaryContentType = outputFormat.parse(text);
  const file: CommentaryFile = {
    bookId: ref.bookId,
    chapter: ref.chapter,
    status: 'draft',
    generatedBy: { model: servedBy, date: new Date().toLocaleDateString('sv-SE'), guidelines: GUIDELINES_HASH },
    ...content,
  };
  return { file, validation: validateCommentary(file, ref) };
}

function saveFile(ref: ChapterRef, file: CommentaryFile, warnings: string[], errors: string[]): Outcome {
  writeJson(commentaryPath(ref.bookId, ref.chapter), file);
  const notes = [...errors.map((e) => `✗ ${e}`), ...warnings.map((w) => `! ${w}`)];
  return {
    ref,
    ok: errors.length === 0,
    message: errors.length
      ? `已保存，但有 ${errors.length} 个问题需要人工修正:\n      ${notes.join('\n      ')}`
      : warnings.length
        ? `已保存（${warnings.length} 条提示）:\n      ${notes.join('\n      ')}`
        : '已保存',
  };
}

function textOf(message: { content: { type: string; text?: string }[] }): string {
  return message.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('');
}

// ---------------------------------------------------------------------------
// 选章
// ---------------------------------------------------------------------------

function selectChapters(): ChapterRef[] {
  if (!positionals.length) {
    console.error('请指定要生成的章节，例如: npm run commentary:generate -- john:3\n（运行 node scripts/generate_commentary.ts --help 无效时请查看脚本开头的说明）');
    process.exit(1);
  }
  const all = resolveTargets(positionals);
  const selected: ChapterRef[] = [];
  let skippedDraft = 0;
  let skippedReviewed = 0;
  for (const ref of all) {
    const existing = readCommentary(ref.bookId, ref.chapter);
    if (existing?.status === 'reviewed' && !opts['overwrite-reviewed']) skippedReviewed++;
    else if (existing && !opts.force && !opts['overwrite-reviewed']) skippedDraft++;
    else selected.push(ref);
  }
  if (skippedDraft) console.log(`跳过 ${skippedDraft} 章已有草稿（加 --force 重新生成）`);
  if (skippedReviewed) console.log(`跳过 ${skippedReviewed} 章已审核的解经`);
  return selected;
}

// ---------------------------------------------------------------------------
// 直接生成
// ---------------------------------------------------------------------------

async function generateOne(client: Anthropic, ref: ChapterRef): Promise<Outcome> {
  // 节号或引用出错时自动重试一次
  for (let attempt = 1; attempt <= 2; attempt++) {
    const stream = client.beta.messages.stream({
      ...requestParams(ref),
      // 遇到安全分类器误拒时，服务器自动换用备用模型重试
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    const message = await stream.finalMessage();

    if (message.stop_reason === 'refusal') {
      return { ref, ok: false, message: `模型拒绝生成（${message.stop_details?.category ?? '未知原因'}），请人工撰写或稍后重试` };
    }
    if (message.stop_reason === 'max_tokens') {
      return { ref, ok: false, message: '输出超出长度上限，未保存' };
    }

    let built;
    try {
      built = buildFile(ref, textOf(message), message.model);
    } catch (e) {
      if (attempt === 2) return { ref, ok: false, message: `输出无法解析: ${(e as Error).message}` };
      continue;
    }
    const { file, validation } = built;
    if (validation.errors.length && attempt === 1) {
      console.log(`  ↻ ${label(ref)} 校验未通过，重试一次: ${validation.errors[0]}`);
      continue;
    }
    const u = message.usage;
    console.log(`  · ${label(ref)} tokens: 输入 ${u.input_tokens}（缓存读 ${u.cache_read_input_tokens ?? 0}）/ 输出 ${u.output_tokens}`);
    return saveFile(ref, file, validation.warnings, validation.errors);
  }
  return { ref, ok: false, message: '生成失败' };
}

async function runDirect(client: Anthropic, refs: ChapterRef[]) {
  const concurrency = Math.max(1, Number(opts.concurrency) || 2);
  const queue = [...refs];
  const outcomes: Outcome[] = [];
  const worker = async () => {
    for (let ref = queue.shift(); ref; ref = queue.shift()) {
      console.log(`→ 生成 ${label(ref)} ...`);
      let outcome: Outcome;
      try {
        outcome = await generateOne(client, ref);
      } catch (e) {
        outcome = { ref, ok: false, message: describeError(e) };
      }
      console.log(`${outcome.ok ? '✓' : '✗'} ${label(ref)}: ${outcome.message}`);
      outcomes.push(outcome);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, refs.length) }, worker));
  return outcomes;
}

// ---------------------------------------------------------------------------
// 批处理（Message Batches API，半价）
// ---------------------------------------------------------------------------

interface BatchState {
  id: string;
  createdAt: string;
  model: string;
  effort: string;
  guidelines: string;
  chapters: ChapterRef[];
}

async function submitBatch(client: Anthropic, refs: ChapterRef[]) {
  const batch = await client.messages.batches.create({
    requests: refs.map((ref) => ({ custom_id: `${ref.bookId}_${ref.chapter}`, params: requestParams(ref) })),
  });
  mkdirSync(BATCH_STATE_DIR, { recursive: true });
  const state: BatchState = {
    id: batch.id,
    createdAt: new Date().toISOString(),
    model,
    effort,
    guidelines: GUIDELINES_HASH,
    chapters: refs,
  };
  writeJson(`${BATCH_STATE_DIR}/${batch.id}.json`, state);
  console.log(`已提交批处理 ${batch.id}，共 ${refs.length} 章。`);
  console.log('通常 1 小时内完成（最长 24 小时）。之后运行: npm run commentary:generate -- --collect');
}

async function collectBatches(client: Anthropic) {
  if (!existsSync(BATCH_STATE_DIR)) {
    console.log('没有待取回的批处理任务。');
    return [];
  }
  const files = readdirSync(BATCH_STATE_DIR).filter((f) => f.endsWith('.json'));
  if (!files.length) console.log('没有待取回的批处理任务。');
  const outcomes: Outcome[] = [];
  for (const f of files) {
    const state = readJson<BatchState>(`${BATCH_STATE_DIR}/${f}`);
    const batch = await client.messages.batches.retrieve(state.id);
    if (batch.processing_status !== 'ended') {
      const c = batch.request_counts;
      console.log(`… ${state.id} 仍在处理：完成 ${c.succeeded + c.errored}/${state.chapters.length}，处理中 ${c.processing}`);
      continue;
    }
    console.log(`取回 ${state.id}（${state.chapters.length} 章）`);
    for await (const result of await client.messages.batches.results(state.id)) {
      const [bookId, ch] = result.custom_id.split('_');
      const ref = { bookId, chapter: Number(ch) };
      let outcome: Outcome;
      const r = result.result;
      if (r.type !== 'succeeded') {
        outcome = { ref, ok: false, message: `批处理 ${r.type}，请用直接模式重新生成` };
      } else if (r.message.stop_reason === 'refusal' || r.message.stop_reason === 'max_tokens') {
        outcome = { ref, ok: false, message: `生成中止（${r.message.stop_reason}），请用直接模式重新生成` };
      } else {
        try {
          const { file, validation } = buildFile(ref, textOf(r.message), r.message.model);
          const existing = readCommentary(ref.bookId, ref.chapter);
          outcome =
            existing?.status === 'reviewed'
              ? { ref, ok: false, message: '该章在等待期间已被审核，未覆盖' }
              : saveFile(ref, file, validation.warnings, validation.errors);
        } catch (e) {
          outcome = { ref, ok: false, message: `输出无法解析: ${(e as Error).message}` };
        }
      }
      console.log(`${outcome.ok ? '✓' : '✗'} ${label(ref)}: ${outcome.message}`);
      outcomes.push(outcome);
    }
    unlinkSync(`${BATCH_STATE_DIR}/${f}`);
  }
  return outcomes;
}

// ---------------------------------------------------------------------------

function describeError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return '认证失败：请先运行 `ant auth login`，或设置 ANTHROPIC_API_KEY';
  if (e instanceof Anthropic.PermissionDeniedError) return `没有权限: ${e.message}`;
  if (e instanceof Anthropic.RateLimitError) return '触发速率限制，请降低 --concurrency 或稍后重试';
  if (e instanceof Anthropic.BadRequestError) return `请求无效: ${e.message}`;
  if (e instanceof Anthropic.APIError) return `API 错误 ${e.status}: ${e.message}`;
  return (e as Error).message ?? String(e);
}

function summarize(outcomes: Outcome[]) {
  if (!outcomes.length) return;
  const failed = outcomes.filter((o) => !o.ok);
  console.log(`\n完成：${outcomes.length - failed.length} 章成功，${failed.length} 章需要处理。`);
  if (failed.length) console.log(`需要处理: ${failed.map((o) => `${o.ref.bookId}:${o.ref.chapter}`).join(' ')}`);
  writeCommentaryIndex();
}

async function main() {
  if (opts.collect) {
    summarize(await collectBatches(new Anthropic({ maxRetries: 4 })));
    return;
  }
  const refs = selectChapters();
  if (!refs.length) {
    console.log('没有需要生成的章节。');
    return;
  }
  console.log(`将生成 ${refs.length} 章（模型 ${model}，effort ${effort}，${opts.batch ? '批处理' : '直接生成'}）`);
  if (opts['dry-run']) {
    console.log(refs.map((r) => `${r.bookId}:${r.chapter}`).join(' '));
    return;
  }
  const client = new Anthropic({ maxRetries: 4 });
  try {
    if (opts.batch) await submitBatch(client, refs);
    else summarize(await runDirect(client, refs));
  } catch (e) {
    console.error(`✗ ${describeError(e)}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(`✗ ${describeError(e)}`);
  process.exit(1);
});
