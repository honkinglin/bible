/**
 * 本地审核模式的接口：只在 `npm run dev` 时挂到开发服务器上，构建和线上网站里都没有。
 * 页面在 /review（src/review/ReviewPage.tsx），通过下面几个接口读写 public/data/commentaries/ 里的文件。
 *
 *   GET  /__review/list                     所有已有解经的章节和状态
 *   GET  /__review/chapter?book=john&ch=3   读取一章解经，附带校验结果
 *   POST /__review/save                     保存修改 / 通过审核 / 撤回为草稿
 *
 * 为了安全，只接受来自本机（localhost）的请求：开发服务器开放在局域网上，但别的设备不能改文件。
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import {
  type CommentaryFile,
  commentaryPath,
  getBook,
  listCommentaryFiles,
  readCommentary,
  readJson,
  validateCommentary,
  writeCommentaryIndex,
  writeJson,
} from './lib/commentary.ts';

type Action = 'save' | 'approve' | 'unreview';

interface SaveRequest {
  bookId: string;
  chapter: number;
  data: CommentaryFile;
  action: Action;
  by?: string;
  note?: string;
}

const isLoopback = (addr: string | undefined) =>
  !!addr && (addr === '::1' || addr.startsWith('127.') || addr === '::ffff:127.0.0.1');

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 2_000_000) throw new Error('内容太大');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf-8'));
}

/** 检查书卷和章号，返回规范的书卷 id；不合法时抛错（也防止拼出奇怪的文件路径） */
function checkRef(bookId: unknown, chapter: unknown): { bookId: string; chapter: number } {
  if (typeof bookId !== 'string') throw new Error('缺少书卷');
  const book = getBook(bookId);
  const ch = Number(chapter);
  if (!Number.isInteger(ch) || ch < 1 || ch > book.totalChapters) throw new Error(`${book.nameZh}没有第 ${chapter} 章`);
  return { bookId: book.id, chapter: ch };
}

function list() {
  return listCommentaryFiles().map((f) => {
    let status: CommentaryFile['status'] = 'draft';
    let review: CommentaryFile['review'];
    try {
      const c = readJson<CommentaryFile>(f.path);
      status = c.status ?? 'draft';
      review = c.review;
    } catch {
      // 损坏的文件仍列出来，打开时会看到错误
    }
    const book = getBook(f.bookId);
    return { bookId: f.bookId, chapter: f.chapter, order: book.order, nameZh: book.nameZh, status, review };
  });
}

function save(body: SaveRequest) {
  const ref = checkRef(body.bookId, body.chapter);
  if (!['save', 'approve', 'unreview'].includes(body.action)) throw new Error('未知操作');
  const existing = readCommentary(ref.bookId, ref.chapter);
  if (!existing) throw new Error('这一章还没有解经文件，不能在这里新建');

  // 元数据以服务器为准，页面只能改内容；键的顺序和现有文件一致（元数据在前），这样 git diff 只显示改动的文字
  const { review: _r, status: _s, bookId: _b, chapter: _c, generatedBy: _g, ...content } = body.data ?? ({} as CommentaryFile);

  let status = existing.status;
  let review = existing.review;
  if (body.action === 'approve') {
    const by = body.by?.trim();
    if (!by) throw new Error('请先填写审核人');
    status = 'reviewed';
    review = { by, at: new Date().toLocaleDateString('sv-SE'), ...(body.note?.trim() ? { note: body.note.trim() } : {}) };
  } else if (body.action === 'unreview') {
    status = 'draft';
    review = undefined;
  }

  const file = {
    bookId: ref.bookId,
    chapter: ref.chapter,
    status,
    ...(existing.generatedBy ? { generatedBy: existing.generatedBy } : {}),
    ...(review ? { review } : {}),
    ...content,
  } as CommentaryFile;

  const result = validateCommentary(file, ref);
  if (result.errors.length) return { ok: false as const, ...result };

  writeJson(commentaryPath(ref.bookId, ref.chapter), file);
  writeCommentaryIndex();
  return { ok: true as const, file, ...result };
}

export function reviewServer(): Plugin {
  return {
    name: 'bible-review-server',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__review', async (req, res) => {
        if (!isLoopback(req.socket.remoteAddress)) return send(res, 403, { error: '审核模式只能在本机使用' });
        const url = new URL(req.url ?? '/', 'http://localhost');
        try {
          if (req.method === 'GET' && url.pathname === '/list') return send(res, 200, list());
          if (req.method === 'GET' && url.pathname === '/chapter') {
            const ref = checkRef(url.searchParams.get('book'), url.searchParams.get('ch'));
            const data = readCommentary(ref.bookId, ref.chapter);
            if (!data) return send(res, 404, { error: '这一章还没有解经' });
            return send(res, 200, { data, ...validateCommentary(data, ref) });
          }
          if (req.method === 'POST' && url.pathname === '/save') {
            const result = save((await readBody(req)) as SaveRequest);
            return send(res, result.ok ? 200 : 422, result);
          }
          send(res, 404, { error: '没有这个接口' });
        } catch (e) {
          send(res, 400, { error: (e as Error).message });
        }
      });
    },
  };
}
