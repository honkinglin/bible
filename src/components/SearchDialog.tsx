import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, Sparkles, X } from 'lucide-react';
import type { ThemeMode, UiLang } from '../types/bible';
import { loadSearch, searchBible, type SearchHit, type SearchResponse } from '../lib/search';

export interface SearchTarget {
  bookId: string;
  chapter: number;
  verse?: number;
  /** 匹配在解经里：跳转后打开解经面板 */
  openNotes?: boolean;
}

interface SearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (target: SearchTarget) => void;
  uiLang: UiLang;
  theme: ThemeMode;
}

const EXAMPLES = ['尼哥德慕', '爱仇敌', '重生', '亚伯拉罕', 'Good Samaritan'];

/** 一个可以点击的选项（键盘上下键在这些选项之间移动） */
interface Option {
  key: string;
  target: SearchTarget;
}

export const SearchDialog: React.FC<SearchDialogProps> = ({ isOpen, onClose, onSelect, uiLang, theme }) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 打开时聚焦输入框，并提前下载索引
  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    inputRef.current?.select();
    loadSearch().catch(() => setError(true));
  }, [isOpen]);

  // 输入停顿 150ms 后再搜索
  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (!q) {
      setResponse(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      searchBible(q)
        .then((r) => {
          if (cancelled) return;
          setResponse(r);
          setError(false);
          setActive(0);
        })
        .catch(() => !cancelled && setError(true))
        .finally(() => !cancelled && setLoading(false));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  const options = useMemo<Option[]>(() => {
    const out: Option[] = [];
    for (const r of response?.results ?? []) {
      if (!r.hits.length) out.push({ key: `${r.bookId}/${r.chapter}`, target: { bookId: r.bookId, chapter: r.chapter } });
      for (const h of r.hits)
        out.push(
          h.kind === 'verse'
            ? { key: `${r.bookId}/${r.chapter}/${h.verse}`, target: { bookId: r.bookId, chapter: r.chapter, verse: h.verse } }
            : { key: `${r.bookId}/${r.chapter}#${h.label}`, target: { bookId: r.bookId, chapter: r.chapter, openNotes: true } },
        );
    }
    return out;
  }, [response]);

  // 键盘选中的项保持在可见范围内
  useEffect(() => {
    listRef.current?.querySelector(`[data-option="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!isOpen) return null;

  const choose = (target: SearchTarget) => {
    onSelect(target);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && options[active]) {
      e.preventDefault();
      choose(options[active].target);
    }
  };

  const terms = response?.terms ?? [];
  let index = -1; // 渲染时给每个选项编号，和 options 的顺序一致
  const optionClass = (i: number) =>
    `w-full text-left px-3 py-2.5 rounded-xl transition-colors ${
      i === active ? (isDark ? 'bg-neutral-800' : 'bg-amber-50') : isDark ? 'hover:bg-neutral-800/60' : 'hover:bg-stone-100'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center sm:p-4 sm:pt-[10vh] bg-black/50 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isZh ? '搜索' : 'Search'}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className={`w-full h-full sm:h-auto sm:max-h-[75vh] sm:max-w-2xl flex flex-col sm:rounded-2xl shadow-2xl overflow-hidden border ${
          isDark ? 'bg-neutral-900 border-neutral-800 text-stone-200' : 'bg-[#fdfbf8] border-stone-200 text-stone-800'
        }`}
      >
        {/* 输入框 */}
        <div className={`flex items-center gap-3 px-4 h-14 border-b ${isDark ? 'border-neutral-800' : 'border-stone-200'}`}>
          {loading ? <Loader2 className="w-5 h-5 animate-spin opacity-50" /> : <Search className="w-5 h-5 opacity-50" />}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isZh ? '搜索经文和解经，例如：尼哥德慕、爱仇敌、Abraham' : 'Search Scripture and notes, e.g. Nicodemus, 爱仇敌'}
            className="flex-1 bg-transparent outline-none text-base placeholder:opacity-50"
            aria-label={isZh ? '搜索关键词' : 'Search terms'}
            enterKeyHint="search"
          />
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-200/50" aria-label={isZh ? '关闭' : 'Close'}>
            <X className="w-5 h-5 opacity-60" />
          </button>
        </div>

        {/* 结果 */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2">
          {error ? (
            <p className="px-3 py-8 text-center text-sm opacity-70">
              {import.meta.env.DEV
                ? '本地还没有搜索索引：先运行 npm run build && npm run search:dev'
                : isZh
                  ? '搜索暂时无法使用，请检查网络后再试。'
                  : 'Search is unavailable right now. Check your connection and try again.'}
            </p>
          ) : !query.trim() ? (
            <div className="px-3 py-6 text-sm">
              <p className="opacity-60 mb-3">{isZh ? '可以搜人名、地名、词语或整句经文，中英文都可以：' : 'Search for names, places, words or whole phrases, in Chinese or English:'}</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setQuery(ex)}
                    className={`px-3 py-1.5 rounded-full border text-xs ${isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 hover:bg-stone-100'}`}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : response && !response.results.length && !loading ? (
            <p className="px-3 py-8 text-center text-sm opacity-60">{isZh ? '没有找到相关的经文或解经。' : 'No matching verses or notes.'}</p>
          ) : (
            response && (
              <>
                <p className="px-3 pt-1 pb-2 text-[11px] opacity-50">
                  {isZh
                    ? `共 ${response.total} 章${response.total > response.results.length ? `，显示最相关的 ${response.results.length} 章` : ''}`
                    : `${response.total} chapters${response.total > response.results.length ? `, showing the top ${response.results.length}` : ''}`}
                </p>
                {response.results.map((r) => (
                  <section key={`${r.bookId}/${r.chapter}`} className="mb-2">
                    <h3 className="px-3 pt-2 pb-1 text-xs font-bold text-sacred-700 font-serif">{r.title}</h3>
                    {r.hits.length ? (
                      r.hits.map((h) => {
                        const i = ++index;
                        return (
                          <button
                            key={h.kind === 'verse' ? h.verse : h.label}
                            data-option={i}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(options[i].target)}
                            className={optionClass(i)}
                          >
                            <HitView hit={h} terms={terms} isZh={isZh} />
                          </button>
                        );
                      })
                    ) : (
                      (() => {
                        const i = ++index;
                        return (
                          <button data-option={i} onMouseEnter={() => setActive(i)} onClick={() => choose(options[i].target)} className={optionClass(i)}>
                            <p className="text-sm leading-relaxed line-clamp-2">
                              <Highlight text={r.excerpt} terms={terms} />
                            </p>
                          </button>
                        );
                      })()
                    )}
                  </section>
                ))}
              </>
            )
          )}
        </div>

        <div className={`hidden sm:flex items-center gap-4 px-4 py-2 border-t text-[11px] opacity-50 ${isDark ? 'border-neutral-800' : 'border-stone-200'}`}>
          <span>↑↓ {isZh ? '选择' : 'move'}</span>
          <span>Enter {isZh ? '打开' : 'open'}</span>
          <span>Esc {isZh ? '关闭' : 'close'}</span>
        </div>
      </div>
    </div>
  );
};

const HitView: React.FC<{ hit: SearchHit; terms: string[]; isZh: boolean }> = ({ hit, terms, isZh }) =>
  hit.kind === 'verse' ? (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex-shrink-0 text-[11px] font-bold font-mono text-sacred-700 w-7 text-right">{hit.verse}</span>
      <div className="min-w-0">
        <p className="text-sm leading-relaxed font-serif">
          <Highlight text={hit.zh} terms={terms} />
        </p>
        {hit.en && (
          <p className="text-xs leading-relaxed italic opacity-60 line-clamp-2">
            <Highlight text={hit.en} terms={terms} />
          </p>
        )}
      </div>
    </div>
  ) : (
    <div className="flex gap-2.5 items-start">
      <span className="mt-0.5 flex-shrink-0 inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
        <Sparkles className="w-3 h-3" />
        {isZh ? '解经' : 'Notes'}
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-relaxed font-serif line-clamp-2">
          <Highlight text={hit.label} terms={terms} />
        </p>
        {hit.excerpt && (
          <p className="text-xs leading-relaxed opacity-60 line-clamp-2">
            <Highlight text={hit.excerpt} terms={terms} />
          </p>
        )}
      </div>
    </div>
  );

/** 把文字里的关键词标出来（不用 innerHTML） */
const Highlight: React.FC<{ text: string; terms: string[] }> = ({ text, terms }) => {
  const usable = terms.filter((t) => t.length > (/[㐀-鿿]/.test(t) ? 0 : 1));
  if (!usable.length) return <>{text}</>;
  const pattern = new RegExp(`(${usable.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return (
    <>
      {text.split(pattern).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-amber-200/70 text-inherit rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
};
