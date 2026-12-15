/**
 * 构建后预渲染：给每一章、关于页、首页各生成一份静态 HTML，并生成 sitemap.xml 和 robots.txt。
 * 由 `npm run build` 在 vite build 之后自动运行（每次 vite build 之后只能运行一次，因为它会改写 dist/index.html）。
 *
 * 为什么需要：网站本身是单页应用，经文要等 JavaScript 运行后才出现。
 * 百度、微信、社交平台的分享卡片等基本不运行 JavaScript，只看最初的 HTML。
 * 预渲染后，每一章的 HTML 里直接带有标题、简介、经文和解经问答，React 启动后会替换成完整的阅读界面。
 *
 * 网址前缀（canonical、sitemap、分享卡片图片需要完整网址）按顺序取：
 *   1. 环境变量 SITE_URL，例如 https://bible.example.com（绑定自己的域名后在 Vercel 里设置）
 *   2. Vercel 构建时自动提供的 VERCEL_PROJECT_PRODUCTION_URL
 *   都没有时（例如本地构建）只省略这些需要完整网址的标签，其余照常生成。
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type BookMeta, type CommentaryFile, type Verse, getBook, loadBookVerses, loadBooks, readCommentary } from './lib/commentary.ts';

const DIST = 'dist';
const SITE_NAME = '圣经微光';
const SITE_NAME_EN = 'Bible Insights';
const OG_IMAGE = '/og.png';

const rawOrigin = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || '';
const ORIGIN = rawOrigin ? (rawOrigin.startsWith('http') ? rawOrigin : `https://${rawOrigin}`).replace(/\/+$/, '') : '';

const template = readFileSync(join(DIST, 'index.html'), 'utf-8');
// 本地开发时 public/pagefind 里可能有旧的搜索索引被复制进来；删掉，构建最后由 pagefind 重新生成
rmSync(join(DIST, 'pagefind'), { recursive: true, force: true });
if (!template.includes('<!--seo-->') || !template.includes('<div id="root"></div>')) {
  console.error(
    '✗ dist/index.html 里找不到 <!--seo--> 标记或空的 <div id="root"></div>。\n' +
      '  它可能已经预渲染过了：请运行 npm run build 重新构建（预渲染会自动执行）；或检查 index.html 里的标记是否被删掉。',
  );
  process.exit(1);
}

// ---------- 工具 ----------

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 去掉表示「原文没有、翻译补充」的方括号（和合本里很多，BSB 偶尔有） */
const plain = (s: string) => s.replace(/[[\]]/g, '');

/** 某节在某译本里的文字（没有则为空字符串） */
const text = (v: Verse, id: string) => (typeof v[id] === 'string' ? (v[id] as string) : '');

/** 截断成适合 meta description 的长度 */
function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/[，,、；;：:\s]+$/, '')}…`;
}

/** 解经标题通常是「马太福音 第 5 章：山上宝训的开篇」，去掉前面的书名章号，只留主题 */
function topicOf(title: string, book: BookMeta, ch: number): string {
  const name = book.nameZh.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const topic = title.replace(new RegExp(`^\\s*${name}\\s*第?\\s*${ch}\\s*章?\\s*[：:·—-]?\\s*`), '').trim();
  return topic || title;
}

const abs = (path: string) => (ORIGIN ? `${ORIGIN}${path}` : '');

interface PageMeta {
  path: string;
  title: string;
  description: string;
  type?: 'website' | 'article';
  noindex?: boolean;
}

function headTags(m: PageMeta): string {
  const url = abs(m.path);
  const image = abs(OG_IMAGE);
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    m.noindex ? `<meta name="robots" content="noindex" />` : '',
    url && !m.noindex ? `<link rel="canonical" href="${url}" />` : '',
    `<meta property="og:site_name" content="${SITE_NAME} ${SITE_NAME_EN}" />`,
    `<meta property="og:type" content="${m.type ?? 'website'}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta property="og:locale:alternate" content="en_US" />`,
    url ? `<meta property="og:url" content="${url}" />` : '',
    image ? `<meta property="og:image" content="${image}" />` : '',
    image ? `<meta property="og:image:width" content="1200" />` : '',
    image ? `<meta property="og:image:height" content="630" />` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    image ? `<meta name="twitter:image" content="${image}" />` : '',
    STATIC_STYLE,
  ];
  return tags.filter(Boolean).join('\n    ');
}

/** 预渲染内容的样式：Tailwind 不会扫描这些构建后生成的 HTML，所以单独写一小段 */
const STATIC_STYLE = `<style>
      .pre{max-width:42rem;margin:0 auto;padding:2rem 1.25rem 4rem;font-family:"Noto Serif SC","Songti SC",Georgia,serif;line-height:1.85;color:#382f24}
      .pre a{color:#a34832}
      .pre h1{font-size:1.75rem;margin:0 0 .25rem}
      .pre h2{font-size:1.15rem;margin:2rem 0 .5rem}
      .pre h3{font-size:1rem;margin:1.25rem 0 .25rem}
      .pre .sub{opacity:.65;font-size:.9rem;margin:0 0 1.5rem}
      .pre .en{font-family:system-ui,sans-serif;font-style:italic;opacity:.75;font-size:.92rem}
      .pre .v{margin:0 0 .9rem}
      .pre sup{color:#a34832;font-weight:700;margin-right:.3rem}
      .pre nav{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem;margin:2rem 0;font-family:system-ui,sans-serif;font-size:.9rem}
      .pre footer{margin-top:2.5rem;font-size:.75rem;opacity:.6;font-family:system-ui,sans-serif}
      .pre ul{padding-left:1.1rem}
      html[data-boot-theme='dark'] .pre{color:#e4dfd7}
      html[data-boot-theme='dark'] .pre a,html[data-boot-theme='dark'] .pre sup{color:#e39a85}
    </style>`;

/** attrs：给内容容器加的属性，例如章节页的 Pagefind 搜索标记 */
function render(meta: PageMeta, body: string, attrs = ''): string {
  return template
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, headTags(meta))
    .replace('<div id="root"></div>', `<div id="root">${body ? `<div class="pre"${attrs}>${body}</div>` : ''}</div>`);
}

function write(file: string, html: string) {
  const path = join(DIST, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html);
}

const chapterPath = (b: BookMeta, ch: number) => `/${b.id}/${ch}`;
const CREDITS = '经文：新标点和合本（公有领域）；Berean Standard Bible（公有领域）。';
const navLinks = (extra = '') =>
  `<nav data-pagefind-ignore>${extra}<a href="/">首页</a><a href="/about">关于本站</a></nav>`;

// ---------- 章节页 ----------

const books = loadBooks();
const sitemap: string[] = ['/', '/about', '/plan'];
let commentaryPages = 0;

books.forEach((book, bi) => {
  const chapters = loadBookVerses(book.id);
  for (let ch = 1; ch <= book.totalChapters; ch++) {
    const verses = chapters[ch - 1] ?? [];
    const c: CommentaryFile | null = readCommentary(book.id, ch);
    const path = chapterPath(book, ch);
    sitemap.push(path);

    const heading = `${book.nameZh} ${ch} · ${book.nameEn} ${ch}`;
    const title = c
      ? `${book.nameZh}第${ch}章：${topicOf(c.title.zh, book, ch)} · ${book.nameEn} ${ch} | ${SITE_NAME}`
      : `${book.nameZh}第${ch}章 中英对照 · ${book.nameEn} ${ch} | ${SITE_NAME}`;
    const summary = c ? c.funOverview.zh : verses.map((v) => plain(text(v, 'zh_cuv'))).join('');
    const description = clip(`${book.nameZh}第${ch}章（${book.nameEn} ${ch}）：${summary}`, 120);

    const parts: string[] = [];
    // 搜索（Pagefind）只索引章节页：data-pagefind-meta 记录标题和书卷/章，data-pagefind-ignore 排除节号、导航等
    parts.push(`<h1 data-pagefind-meta="title">${esc(heading)}</h1>`);
    parts.push(`<p class="sub" data-pagefind-ignore>${esc(book.categoryZh)} · ${esc(book.categoryEn)}</p>`);

    if (c) {
      commentaryPages++;
      parts.push(`<h2 id="notes">${esc(c.title.zh)} <span class="en">${esc(c.title.en)}</span></h2>`);
      parts.push(`<p>${esc(c.funOverview.zh)}</p>`, `<p class="en">${esc(c.funOverview.en)}</p>`);
      if (c.qaList.length) {
        parts.push(`<h2 data-pagefind-ignore>读者常问 · Questions</h2>`);
        for (const qa of c.qaList) {
          parts.push(
            `<h3 id="${esc(qa.id)}">${esc(qa.question.zh)}</h3>`,
            `<p>${esc(qa.answer.zh)}</p>`,
            `<p class="en"><strong>${esc(qa.question.en)}</strong> ${esc(qa.answer.en)}</p>`,
          );
        }
      }
      parts.push(`<h2 id="takeaway">生活应用 · Takeaway</h2>`, `<p>${esc(c.lifeTakeaway.zh)}</p>`, `<p class="en">${esc(c.lifeTakeaway.en)}</p>`);
      parts.push(`<h2 id="scripture" data-pagefind-ignore>经文 · Scripture</h2>`);
    }

    for (const v of verses) {
      const zh = esc(plain(text(v, 'zh_cuv')));
      const en = esc(plain(text(v, 'en_bsb')));
      parts.push(`<p class="v" id="verse-${v.verse}"><sup data-pagefind-ignore>${v.verse}</sup>${zh}<br /><span class="en" lang="en">${en}</span></p>`);
    }

    const prev = ch > 1 ? { b: book, ch: ch - 1 } : bi > 0 ? { b: books[bi - 1], ch: books[bi - 1].totalChapters } : null;
    const next = ch < book.totalChapters ? { b: book, ch: ch + 1 } : bi < books.length - 1 ? { b: books[bi + 1], ch: 1 } : null;
    parts.push(
      navLinks(
        (prev ? `<a href="${chapterPath(prev.b, prev.ch)}">← ${esc(prev.b.nameZh)} ${prev.ch}</a>` : '') +
          (next ? `<a href="${chapterPath(next.b, next.ch)}">${esc(next.b.nameZh)} ${next.ch} →</a>` : ''),
      ),
    );
    parts.push(`<footer data-pagefind-ignore>${CREDITS}</footer>`);

    write(
      `${book.id}/${ch}.html`,
      render({ path, title, description, type: 'article' }, parts.join('\n'), ` data-pagefind-body data-pagefind-meta="ref:${book.id}/${ch}"`),
    );
  }
});

// ---------- 关于页 ----------

write(
  'about.html',
  render(
    {
      path: '/about',
      title: `关于本站 · 信仰立场与解经方式 | ${SITE_NAME}`,
      description:
        '圣经微光是一个免费的中英双语读经网站。这里说明我们的信仰立场（使徒信经、尼西亚信经）、AI 辅助解经的原则，以及如何反馈错误。',
    },
    `<h1>关于本站</h1><p>圣经微光是一个免费的中英双语读经网站。这里介绍我们的信仰立场、AI 辅助解经的原则和反馈方式。</p>${navLinks()}`,
  ),
);

// ---------- 读经计划（计划内容在 src/lib/readingPlan.ts） ----------

write(
  'plan.html',
  render(
    {
      path: '/plan',
      title: `读经计划 · 一年读完圣经 | ${SITE_NAME}`,
      description: '免费的读经计划：一年读完圣经、新约 90 天、四福音 30 天、诗篇与箴言 60 天。每天读一点，进度保存在你的设备上。',
    },
    `<h1>读经计划</h1><ul><li>一年读完圣经（365 天）</li><li>新约 90 天</li><li>四福音 30 天</li><li>诗篇与箴言 60 天</li></ul>${navLinks()}`,
  ),
);

// ---------- 首页：书卷目录，方便搜索引擎找到每一卷 ----------

const bookList = (testament: string) =>
  `<ul>${books
    .filter((b) => b.testament === testament)
    .map((b) => `<li><a href="${chapterPath(b, 1)}">${esc(b.nameZh)} · ${esc(b.nameEn)}</a>（${b.totalChapters} 章）</li>`)
    .join('')}</ul>`;

const homeMeta: PageMeta = {
  path: '/',
  title: `${SITE_NAME} · 中英双语读经与解经 | ${SITE_NAME_EN}`,
  description:
    '免费的中英双语圣经阅读网站：和合本、当代译本与 BSB 对照，逐章解经、读者常见问题和生活应用，帮助每个人读懂圣经。',
};
write(
  'index.html',
  render(
    homeMeta,
    `<h1>${SITE_NAME} · ${SITE_NAME_EN}</h1><p class="sub">${esc(homeMeta.description)}</p>` +
      `<h2>第一次读圣经，可以从这几章开始</h2><ul>${[
        ['john', 1, '认识耶稣最好的起点'],
        ['mark', 1, '最短的福音书'],
        ['psalms', 23, '耶和华是我的牧者'],
        ['matthew', 5, '登山宝训'],
      ]
        .map(([id, ch, why]) => {
          const b = getBook(id as string);
          return `<li><a href="${chapterPath(b, ch as number)}">${esc(b.nameZh)} ${ch} 章</a>：${why}</li>`;
        })
        .join('')}</ul>` +
      `<h2>旧约 · Old Testament</h2>${bookList('OT')}<h2>新约 · New Testament</h2>${bookList('NT')}${navLinks()}<footer>${CREDITS}</footer>`,
  ),
);

// 找不到的网址：仍然载入应用（应用会自动跳到上次阅读的位置），但不让搜索引擎收录
write('404.html', render({ ...homeMeta, title: `${SITE_NAME} | ${SITE_NAME_EN}`, noindex: true }, ''));

// ---------- sitemap.xml / robots.txt ----------

// 不写 <lastmod>：没有每章真实的修改日期，若每次构建都写成当天，搜索引擎会学会忽略它
if (ORIGIN) {
  write(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
      .map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );
}
write('robots.txt', `User-agent: *\nAllow: /\n${ORIGIN ? `\nSitemap: ${ORIGIN}/sitemap.xml\n` : ''}`);

console.log(
  `✓ 预渲染完成：${sitemap.length - 3} 章（其中 ${commentaryPages} 章含解经）+ 首页、关于页、读经计划页` +
    (ORIGIN ? `，网址前缀 ${ORIGIN}，已生成 sitemap.xml` : '\n  ! 没有设置 SITE_URL，已省略 canonical、分享图片和 sitemap.xml（Vercel 上会自动取生产域名）'),
);
