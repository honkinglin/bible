/**
 * 全站搜索：使用 Pagefind 在构建时生成的索引（dist/pagefind/），搜索时按需下载一小部分。
 * 索引来自预渲染的章节页（scripts/prerender.ts），每一节经文是 <p id="verse-N">，
 * 解经段落是 #notes、#q1… #takeaway，所以每个匹配都能定位到具体的节或解经段落。
 *
 * 本地开发时没有索引：先运行 npm run build && npm run search:dev。
 */

export interface PagefindAnchor {
  element: string;
  id: string;
  location: number;
  text: string;
}

export interface PagefindData {
  meta: { title?: string; ref?: string };
  plain_excerpt: string;
  excerpt: string;
  anchors: PagefindAnchor[];
  locations: number[];
}

interface PagefindApi {
  init(): Promise<void>;
  search(query: string): Promise<{ results: { id: string; data(): Promise<PagefindData> }[] }>;
}

export type SearchHit =
  | { kind: 'verse'; verse: number; zh: string; en: string }
  | { kind: 'notes'; label: string; excerpt?: string };

export interface SearchResult {
  bookId: string;
  chapter: number;
  title: string;
  excerpt: string;
  hits: SearchHit[];
}

export interface SearchResponse {
  /** 一共有多少章匹配 */
  total: number;
  results: SearchResult[];
  /** 用来高亮的词（取自 Pagefind 分词后标记的词，加上输入的关键词） */
  terms: string[];
}

const MAX_RESULTS = 20;
const MAX_HITS = 3;
const CJK = /[㐀-鿿]/;

let pagefind: Promise<PagefindApi> | null = null;

/** 第一次打开搜索时才下载 Pagefind（约 30 KB） */
export function loadSearch(): Promise<PagefindApi> {
  if (!pagefind) {
    // 用带域名的完整网址：开发时 Vite 会拦截从代码里 import public/ 下文件的请求，完整网址不会被改写
    const url = `${window.location.origin}/pagefind/pagefind.js`;
    pagefind = (import(/* @vite-ignore */ url) as Promise<PagefindApi>).then(async (api) => {
      await api.init();
      return api;
    });
    pagefind.catch(() => (pagefind = null)); // 失败后允许重试
  }
  return pagefind;
}

/** 输入是一个词组（多个英文单词，或两个字以上的中文）时，同时做整句匹配，让完全吻合的章节排在前面 */
export function wantsPhrase(q: string): boolean {
  return /\S\s+\S/.test(q) || (CJK.test(q) && q.replace(/\s/g, '').length >= 2);
}

const NOTE_LABELS: Record<string, string> = { notes: '一分钟导读', takeaway: '生活应用' };

/** 把匹配位置对应到它所在的节或解经段落；locations 按优先顺序排列（整句匹配在前） */
export function hitsOf(data: PagefindData, locations: number[]): SearchHit[] {
  const anchors = [...data.anchors].sort((a, b) => a.location - b.location);
  const groups = new Map<string, { anchor: PagefindAnchor; count: number; first: number }>();
  for (const loc of locations) {
    let anchor: PagefindAnchor | undefined;
    for (const a of anchors) {
      if (a.location > loc) break;
      anchor = a;
    }
    if (!anchor) continue;
    const g = groups.get(anchor.id);
    if (g) g.count++;
    else groups.set(anchor.id, { anchor, count: 1, first: loc });
  }
  let excerptUsed = false;
  // Map 保留插入顺序：整句匹配到的段落排在前面
  return [...groups.values()]
    .slice(0, MAX_HITS)
    .map(({ anchor }): SearchHit => {
      const m = anchor.id.match(/^verse-(\d+)$/);
      if (!m) {
        // 解经段落只有标题文字，第一个解经结果附上 Pagefind 的摘录，让读者看到匹配的那句话
        const hit: SearchHit = { kind: 'notes', label: NOTE_LABELS[anchor.id] ?? anchor.text };
        if (!excerptUsed) {
          hit.excerpt = data.plain_excerpt;
          excerptUsed = true;
        }
        return hit;
      }
      // 节的文字是「中文 + 英文」连在一起，从第一个英文字母处分开
      const i = anchor.text.search(/[A-Za-z]/);
      return {
        kind: 'verse',
        verse: Number(m[1]),
        zh: (i < 0 ? anchor.text : anchor.text.slice(0, i)).trim(),
        en: i < 0 ? '' : anchor.text.slice(i).trim(),
      };
    });
}

export async function searchBible(query: string): Promise<SearchResponse> {
  const q = query.replace(/["“”]/g, ' ').trim();
  if (!q) return { total: 0, results: [], terms: [] };
  const api = await loadSearch();

  const [phrase, plain] = await Promise.all([wantsPhrase(q) ? api.search(`"${q}"`) : null, api.search(q)]);
  const plainById = new Map(plain.results.map((r) => [r.id, r]));
  const seen = new Set<string>();
  const ordered = [...(phrase?.results ?? []), ...plain.results].filter((r) => !seen.has(r.id) && seen.add(r.id));

  const terms = new Set(q.split(/\s+/).filter(Boolean));
  const results: SearchResult[] = [];
  const pages = await Promise.all(
    ordered.slice(0, MAX_RESULTS).map(async (r) => {
      const d = await r.data();
      // 整句匹配的章节，再补上逐词匹配的位置（例如「要爱你们的仇敌」这样不连续的经文）
      const word = plainById.get(r.id);
      const extra = word && word !== r ? (await word.data()).locations : [];
      return { d, locations: [...d.locations, ...extra] };
    }),
  );
  for (const { d, locations } of pages) {
    for (const m of d.excerpt.matchAll(/<mark>(.*?)<\/mark>/g)) if (m[1].trim()) terms.add(m[1].trim());
    const [bookId, ch] = (d.meta.ref ?? '').split('/');
    if (!bookId || !ch) continue;
    results.push({ bookId, chapter: Number(ch), title: d.meta.title ?? d.meta.ref ?? '', excerpt: d.plain_excerpt, hits: hitsOf(d, locations) });
  }
  return { total: ordered.length, results, terms: [...terms].sort((a, b) => b.length - a.length) };
}
