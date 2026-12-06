/**
 * 本地审核模式（只在 npm run dev 时存在，线上网站不会打包这个文件）。
 * 打开 http://localhost:5173/review ：左边选章节，中间对照经文，右边直接修改解经文字，
 * 然后「保存」或「通过审核」，文件会直接写回 public/data/commentaries/。
 * 读写文件的接口在 scripts/review_server.ts。
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { BookMeta, ChapterData } from '../types/bible';
import type { ChapterCommentary, CommentaryStatus, LocalizedText } from '../types/commentary';
import { fetchBookData } from '../services/bibleService';
import { buildPath, navigate, PAGE_PATHS } from '../lib/router';
import { isString, usePersistentState } from '../lib/storage';

interface ListItem {
  bookId: string;
  chapter: number;
  order: number;
  nameZh: string;
  status: CommentaryStatus;
  review?: { by: string; at: string; note?: string };
}

interface Checks {
  errors: string[];
  warnings: string[];
}

type Action = 'save' | 'approve' | 'unreview';
type Filter = 'draft' | 'reviewed' | 'all';

const reviewPath = (bookId: string, chapter: number) => `${PAGE_PATHS.review}/${bookId}/${chapter}`;
const emptyText = (): LocalizedText => ({ zh: '', en: '' });

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/__review${path}`, init);
  const body = await res.json();
  if (!res.ok && res.status !== 422) throw new Error(body.error ?? `请求失败（${res.status}）`);
  return body as T;
}

export default function ReviewPage({ books, bookId, chapter }: { books: BookMeta[]; bookId: string | null; chapter: number | null }) {
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>('draft');
  const [reviewer, setReviewer] = usePersistentState<string>('reviewer', '', isString);
  const [note, setNote] = useState('');

  const [draft, setDraft] = useState<ChapterCommentary | null>(null);
  const [original, setOriginal] = useState('');
  const [checks, setChecks] = useState<Checks>({ errors: [], warnings: [] });
  const [verses, setVerses] = useState<ChapterData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const dirty = draft !== null && JSON.stringify(draft) !== original;
  const book = books.find((b) => b.id === bookId) ?? null;

  useEffect(() => {
    document.title = '解经审核（本地）| 圣经微光';
  }, []);

  const loadList = useCallback(() => api<ListItem[]>('/list').then(setItems), []);
  useEffect(() => {
    loadList().catch((e) => setLoadError((e as Error).message));
  }, [loadList]);

  // 没选章节时，自动打开第一章待审核的草稿
  useEffect(() => {
    if (bookId && chapter) return;
    const first = items?.find((i) => i.status === 'draft') ?? items?.[0];
    if (first) navigate(reviewPath(first.bookId, first.chapter), { replace: true });
  }, [items, bookId, chapter]);

  // 载入选中的章节：解经 + 经文
  useEffect(() => {
    if (!bookId || !chapter) return;
    let cancelled = false;
    setDraft(null);
    setMessage(null);
    setLoadError(null);
    setNote('');
    api<{ data: ChapterCommentary } & Checks>(`/chapter?book=${encodeURIComponent(bookId)}&ch=${chapter}`)
      .then((r) => {
        if (cancelled) return;
        setDraft(r.data);
        setOriginal(JSON.stringify(r.data));
        setChecks({ errors: r.errors, warnings: r.warnings });
      })
      .catch((e) => !cancelled && setLoadError((e as Error).message));
    fetchBookData(bookId)
      .then((d) => !cancelled && setVerses(d.chapters.find((c) => c.chapter === chapter) ?? null))
      .catch(() => !cancelled && setVerses(null));
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter]);

  // 有没保存的修改时，关闭或刷新页面前提醒
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const go = (path: string) => {
    if (dirty && !window.confirm('还有没保存的修改，确定离开吗？')) return;
    navigate(path);
  };

  const update = (fn: (d: ChapterCommentary) => void) =>
    setDraft((d) => {
      if (!d) return d;
      const next = structuredClone(d);
      fn(next);
      return next;
    });

  const sorted = useMemo(
    () => (items ?? []).slice().sort((a, b) => a.order - b.order || a.chapter - b.chapter),
    [items],
  );
  const nextDraft = useMemo(() => {
    const idx = sorted.findIndex((i) => i.bookId === bookId && i.chapter === chapter);
    return [...sorted.slice(idx + 1), ...sorted.slice(0, Math.max(idx, 0))].find((i) => i.status === 'draft') ?? null;
  }, [sorted, bookId, chapter]);

  const submit = async (action: Action) => {
    if (!draft || !bookId || !chapter) return;
    if (action === 'approve' && !reviewer.trim()) {
      setMessage({ kind: 'error', text: '请先在右上角填写审核人' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ ok: boolean; file?: ChapterCommentary } & Checks>('/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId, chapter, data: draft, action, by: reviewer, note }),
      });
      setChecks({ errors: r.errors, warnings: r.warnings });
      if (!r.ok || !r.file) {
        setMessage({ kind: 'error', text: `有 ${r.errors.length} 个错误，没有保存。请按上面的提示修改。` });
        return;
      }
      setDraft(r.file);
      setOriginal(JSON.stringify(r.file));
      setNote('');
      setMessage({
        kind: 'ok',
        text: action === 'approve' ? '已通过审核并保存' : action === 'unreview' ? '已撤回为草稿' : '已保存',
      });
      await loadList();
    } catch (e) {
      setMessage({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const draftCount = items?.filter((i) => i.status === 'draft').length ?? 0;
  const reviewedCount = (items?.length ?? 0) - draftCount;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 font-sans">
      {/* 顶栏 */}
      <header className="sticky top-0 z-20 h-14 px-4 flex items-center gap-4 border-b border-stone-200 bg-white/95 backdrop-blur">
        <button onClick={() => go(book && chapter ? buildPath(book.id, chapter) : '/')} className="flex items-center gap-1.5 text-sm text-sacred-700 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          回到网站
        </button>
        <div className="font-serif font-bold">解经审核</div>
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">仅在本机，线上看不到这个页面</span>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <label htmlFor="reviewer" className="text-stone-500">审核人</label>
          <input
            id="reviewer"
            value={reviewer}
            onChange={(e) => setReviewer(e.target.value)}
            placeholder="你的名字"
            className="w-36 px-2 py-1 rounded-md border border-stone-300 bg-white"
          />
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)_minmax(0,1.35fr)]">
        {/* 章节列表 */}
        <aside className="lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto border-r border-stone-200 bg-white p-3">
          <div className="flex p-0.5 rounded-lg bg-stone-100 text-xs mb-2">
            {(
              [
                ['draft', `待审核 ${draftCount}`],
                ['reviewed', `已审核 ${reviewedCount}`],
                ['all', '全部'],
              ] as [Filter, string][]
            ).map(([f, label]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 py-1 rounded-md ${filter === f ? 'bg-white shadow-sm font-medium' : 'text-stone-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {!items ? (
            <Loader2 className="w-4 h-4 animate-spin m-3 text-stone-400" />
          ) : (
            <ChapterList
              items={sorted.filter((i) => filter === 'all' || i.status === filter)}
              current={{ bookId, chapter }}
              onSelect={(i) => go(reviewPath(i.bookId, i.chapter))}
            />
          )}
        </aside>

        {/* 经文 */}
        <section className="lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto p-5 border-r border-stone-200">
          <h2 className="font-serif font-bold text-lg mb-1">{book ? `${book.nameZh} ${chapter} · ${book.nameEn} ${chapter}` : '…'}</h2>
          <p className="text-xs text-stone-500 mb-4">和合本 · BSB，对照着检查解经里的节号和引用</p>
          {verses ? (
            <ol className="space-y-2.5">
              {verses.verses.map((v) => (
                <li key={v.verse} className="text-sm leading-relaxed">
                  <span className="inline-block w-6 text-right mr-2 text-xs font-bold text-sacred-700">{v.verse}</span>
                  <span className="font-serif">{v.zh_cuv}</span>
                  <div className="ml-8 text-xs italic text-stone-500">{v.en_bsb}</div>
                </li>
              ))}
            </ol>
          ) : (
            <Loader2 className="w-4 h-4 animate-spin text-stone-400" />
          )}
        </section>

        {/* 编辑区 */}
        <section className="lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto flex flex-col">
          {loadError ? (
            <div className="p-6 text-sm text-red-700">
              {loadError}
              {loadError.includes('Failed to fetch') || loadError.includes('请求失败') ? '（审核模式需要用 npm run dev 打开）' : ''}
            </div>
          ) : !draft ? (
            <div className="p-6">
              <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
            </div>
          ) : (
            <>
              <div className="flex-1 p-5 space-y-6">
                <MetaLine draft={draft} />
                <ChecksBox checks={checks} />
                <Editor draft={draft} update={update} />
              </div>

              {/* 操作栏 */}
              <div className="sticky bottom-0 border-t border-stone-200 bg-white/95 backdrop-blur p-3 space-y-2">
                {message && (
                  <div className={`flex items-center gap-3 text-sm ${message.kind === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
                    <span>{message.text}</span>
                    {message.kind === 'ok' && nextDraft && !dirty && (
                      <button onClick={() => go(reviewPath(nextDraft.bookId, nextDraft.chapter))} className="flex items-center gap-0.5 font-medium text-sacred-700 hover:underline">
                        下一章待审核：{nextDraft.nameZh} {nextDraft.chapter}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="审核备注（可选，例如：改写了第 2 个问答）"
                    className="flex-1 min-w-[12rem] px-2.5 py-1.5 text-sm rounded-md border border-stone-300"
                  />
                  {dirty && <span className="text-xs text-amber-700">有未保存的修改</span>}
                  <button disabled={busy || !dirty} onClick={() => submit('save')} className={btn('secondary')}>
                    <Save className="w-4 h-4" />
                    保存
                  </button>
                  {draft.status === 'reviewed' ? (
                    <button disabled={busy} onClick={() => submit('unreview')} className={btn('secondary')}>
                      <RotateCcw className="w-4 h-4" />
                      撤回为草稿
                    </button>
                  ) : null}
                  <button disabled={busy} onClick={() => submit('approve')} className={btn('primary')}>
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    {draft.status === 'reviewed' ? '保存并重新签名审核' : dirty ? '保存并通过审核' : '通过审核'}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

const btn = (kind: 'primary' | 'secondary') =>
  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
    kind === 'primary' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'border border-stone-300 bg-white hover:bg-stone-100'
  }`;

// ---------------------------------------------------------------------------

function ChapterList({
  items,
  current,
  onSelect,
}: {
  items: ListItem[];
  current: { bookId: string | null; chapter: number | null };
  onSelect: (i: ListItem) => void;
}) {
  if (!items.length) return <p className="text-xs text-stone-400 p-2">这里没有章节</p>;
  const groups: { name: string; items: ListItem[] }[] = [];
  for (const i of items) {
    const last = groups[groups.length - 1];
    if (last && last.items[0].bookId === i.bookId) last.items.push(i);
    else groups.push({ name: i.nameZh, items: [i] });
  }
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.items[0].bookId}>
          <div className="text-xs font-semibold text-stone-500 mb-1">{g.name}</div>
          <div className="flex flex-wrap gap-1">
            {g.items.map((i) => {
              const active = i.bookId === current.bookId && i.chapter === current.chapter;
              return (
                <button
                  key={i.chapter}
                  onClick={() => onSelect(i)}
                  title={i.status === 'reviewed' ? `已审核 · ${i.review?.by ?? ''} ${i.review?.at ?? ''}` : '草稿'}
                  className={`w-9 h-8 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-sacred-600 border-sacred-600 text-white'
                      : i.status === 'reviewed'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {i.chapter}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function MetaLine({ draft }: { draft: ChapterCommentary }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
      {draft.status === 'reviewed' ? (
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
          已审核 · {draft.review?.by} · {draft.review?.at}
        </span>
      ) : (
        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">AI 草稿</span>
      )}
      {draft.generatedBy && (
        <span>
          由 {draft.generatedBy.model} 生成于 {draft.generatedBy.date}
        </span>
      )}
      {draft.review?.note && <span>备注：{draft.review.note}</span>}
    </div>
  );
}

function ChecksBox({ checks }: { checks: Checks }) {
  if (!checks.errors.length && !checks.warnings.length)
    return <div className="text-xs text-emerald-700">✓ 自动校验通过（节号、经文引用、格式）</div>;
  return (
    <div className="space-y-1 text-xs">
      {checks.errors.map((e, i) => (
        <div key={`e${i}`} className="px-2.5 py-1.5 rounded-md bg-red-50 text-red-800 border border-red-200">✗ {e}</div>
      ))}
      {checks.warnings.map((w, i) => (
        <div key={`w${i}`} className="px-2.5 py-1.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200">! {w}</div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 编辑表单

type Update = (fn: (d: ChapterCommentary) => void) => void;

function Editor({ draft, update }: { draft: ChapterCommentary; update: Update }) {
  const verseNotes = draft.verseNotes ?? [];
  const nextId = (prefix: string, ids: string[]) => {
    let n = 1;
    while (ids.includes(`${prefix}${n}`)) n++;
    return `${prefix}${n}`;
  };

  return (
    <div className="space-y-8">
      <Group title="标题与导读">
        <Pair label="标题" value={draft.title} onChange={(v) => update((d) => void (d.title = v))} rows={1} />
        <Pair label="副标题" value={draft.subtitle ?? emptyText()} onChange={(v) => update((d) => void (d.subtitle = v))} rows={1} />
        <Pair label="一分钟导读" value={draft.funOverview} onChange={(v) => update((d) => void (d.funOverview = v))} rows={6} />
        <label className="flex items-center gap-2 text-xs text-stone-500">
          阅读时间
          <input
            value={draft.readingTime ?? ''}
            onChange={(e) => update((d) => void (d.readingTime = e.target.value))}
            className="w-24 px-2 py-1 rounded-md border border-stone-300 text-sm text-stone-800"
          />
        </label>
      </Group>

      <Group
        title={`读者问答（${draft.qaList.length}）`}
        onAdd={() =>
          update((d) =>
            d.qaList.push({ id: nextId('q', d.qaList.map((q) => q.id)), question: emptyText(), answer: emptyText(), relatedVerses: [], tag: emptyText() }),
          )
        }
      >
        {draft.qaList.map((qa, i) => (
          <Item key={qa.id} label={`问答 ${qa.id}`} onRemove={() => update((d) => void d.qaList.splice(i, 1))}>
            <Pair label="标签" value={qa.tag ?? emptyText()} onChange={(v) => update((d) => void (d.qaList[i].tag = v))} rows={1} />
            <Pair label="问题" value={qa.question} onChange={(v) => update((d) => void (d.qaList[i].question = v))} rows={2} />
            <Pair label="回答" value={qa.answer} onChange={(v) => update((d) => void (d.qaList[i].answer = v))} rows={6} />
            <Verses label="关联节号" value={qa.relatedVerses ?? []} onChange={(v) => update((d) => void (d.qaList[i].relatedVerses = v))} />
          </Item>
        ))}
      </Group>

      <Group
        title={`重点经文（${draft.keyHighlights.length}）`}
        onAdd={() =>
          update((d) =>
            d.keyHighlights.push({ id: nextId('h', d.keyHighlights.map((h) => h.id)), verses: [], title: emptyText(), note: emptyText(), badge: emptyText() }),
          )
        }
      >
        {draft.keyHighlights.map((hl, i) => (
          <Item key={hl.id} label={`亮点 ${hl.id}`} onRemove={() => update((d) => void d.keyHighlights.splice(i, 1))}>
            <Verses label="节号" value={hl.verses} onChange={(v) => update((d) => void (d.keyHighlights[i].verses = v))} />
            <Pair label="徽章" value={hl.badge ?? emptyText()} onChange={(v) => update((d) => void (d.keyHighlights[i].badge = v))} rows={1} />
            <Pair label="标题" value={hl.title} onChange={(v) => update((d) => void (d.keyHighlights[i].title = v))} rows={1} />
            <Pair label="说明" value={hl.note} onChange={(v) => update((d) => void (d.keyHighlights[i].note = v))} rows={4} />
          </Item>
        ))}
      </Group>

      <Group
        title={`字词注释（${verseNotes.length}）`}
        onAdd={() => update((d) => void (d.verseNotes = [...(d.verseNotes ?? []), { verse: 1, word: '', note: emptyText() }]))}
      >
        {verseNotes.map((n, i) => (
          <Item key={i} label={`注释 #${i + 1}`} onRemove={() => update((d) => void d.verseNotes!.splice(i, 1))}>
            <div className="flex gap-3">
              <label className="flex items-center gap-2 text-xs text-stone-500">
                节号
                <input
                  type="number"
                  min={1}
                  value={n.verse}
                  onChange={(e) => update((d) => void (d.verseNotes![i].verse = Number(e.target.value)))}
                  className="w-20 px-2 py-1 rounded-md border border-stone-300 text-sm text-stone-800"
                />
              </label>
              <label className="flex flex-1 items-center gap-2 text-xs text-stone-500">
                字词（和合本写法）
                <input
                  value={n.word ?? ''}
                  onChange={(e) => update((d) => void (d.verseNotes![i].word = e.target.value))}
                  className="flex-1 px-2 py-1 rounded-md border border-stone-300 text-sm text-stone-800"
                />
              </label>
            </div>
            <Pair label="注释" value={n.note} onChange={(v) => update((d) => void (d.verseNotes![i].note = v))} rows={3} />
          </Item>
        ))}
      </Group>

      <Group title="生活应用">
        <Pair label="生活应用" value={draft.lifeTakeaway} onChange={(v) => update((d) => void (d.lifeTakeaway = v))} rows={4} />
      </Group>
    </div>
  );
}

function Group({ title, onAdd, children }: { title: string; onAdd?: () => void; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-3 pb-1.5 border-b border-stone-200">
        <h3 className="font-serif font-bold text-base">{title}</h3>
        {onAdd && (
          <button onClick={onAdd} className="flex items-center gap-1 text-xs text-sacred-700 hover:underline">
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
        )}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Item({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="p-3.5 rounded-xl border border-stone-200 bg-white space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-500">{label}</span>
        <button
          onClick={() => window.confirm(`删除${label}？保存后才会真正写入文件。`) && onRemove()}
          className="p-1 rounded text-stone-400 hover:text-red-600 hover:bg-red-50"
          title="删除"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {children}
    </div>
  );
}

const textareaClass =
  'w-full px-2.5 py-1.5 rounded-md border border-stone-300 bg-white text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-sacred-600/30';

function Pair({ label, value, onChange, rows }: { label: string; value: LocalizedText; onChange: (v: LocalizedText) => void; rows: number }) {
  return (
    <div className="grid gap-2 xl:grid-cols-2">
      <label className="block">
        <span className="block text-[11px] text-stone-500 mb-0.5">{label} · 中文</span>
        <textarea
          rows={rows}
          value={value.zh}
          onChange={(e) => onChange({ ...value, zh: e.target.value })}
          className={`${textareaClass} font-serif`}
          style={{ fieldSizing: 'content' } as React.CSSProperties}
          lang="zh"
        />
      </label>
      <label className="block">
        <span className="block text-[11px] text-stone-500 mb-0.5">{label} · English</span>
        <textarea
          rows={rows}
          value={value.en}
          onChange={(e) => onChange({ ...value, en: e.target.value })}
          className={textareaClass}
          style={{ fieldSizing: 'content' } as React.CSSProperties}
          lang="en"
        />
      </label>
    </div>
  );
}

/** 节号列表：输入「3, 14-16」这样的写法，离开输入框时解析 */
function Verses({ label, value, onChange }: { label: string; value: number[]; onChange: (v: number[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  const joined = value.join(', ');
  useEffect(() => setText(joined), [joined]);
  const commit = () => {
    const nums: number[] = [];
    for (const part of text.split(/[,，、\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d+)(?:[-–~](\d+))?$/);
      if (!m) continue;
      const from = Number(m[1]);
      const to = m[2] ? Number(m[2]) : from;
      for (let n = from; n <= to && n - from < 200; n++) if (!nums.includes(n)) nums.push(n);
    }
    onChange(nums);
    setText(nums.join(', '));
  };
  return (
    <label className="flex items-center gap-2 text-xs text-stone-500">
      {label}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        placeholder="例如 3, 14-16"
        className="flex-1 px-2 py-1 rounded-md border border-stone-300 text-sm text-stone-800"
      />
    </label>
  );
}
