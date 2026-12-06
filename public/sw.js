/**
 * Service worker：让读过的章节没网也能打开，并能「添加到主屏幕」。
 * 只在正式构建里注册（src/lib/pwa.ts）。改了缓存规则就把 VERSION 加一，旧缓存会在新版本启用时删掉。
 *
 * 缓存规则：
 * - 页面：先走网络（最多等 4 秒），失败或太慢就用缓存的首页。首页是单页应用的外壳，会根据网址自己显示对应章节，
 *   所以不必每一章都缓存一份网页。每次 service worker 启动后第一次打开页面时，在后台更新首页和它用到的脚本
 * - /assets/：文件名带哈希、内容不变，有缓存就直接用
 * - 解经 /data/commentaries/：先走网络，保证内容是最新的；没网时用缓存
 * - 其他 /data/（经文、书卷列表）：先用缓存马上显示，同时在后台更新
 * - 搜索索引 /pagefind/：用到哪部分缓存哪部分
 * - Google Fonts：缓存下来，之后没网也有思源宋体
 */
const VERSION = 'v1';
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const DATA = 'data-v1'; // 页面里「下载全本圣经」也写这个缓存（src/lib/pwa.ts），两处名字要一致
const SEARCH = `search-${VERSION}`;
const FONTS = 'fonts-v1';
const KEEP = [PAGES, ASSETS, DATA, SEARCH, FONTS];
const NETWORK_TIMEOUT = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(refreshShell().catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (!KEEP.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    const path = url.pathname;
    if (path.startsWith('/_vercel/') || path === '/sw.js') return;
    if (req.mode === 'navigate') return event.respondWith(page(event));
    if (path.startsWith('/assets/')) return event.respondWith(cacheFirst(req, ASSETS));
    if (path.startsWith('/data/commentaries/')) return event.respondWith(networkFirst(event, req, DATA));
    if (path.startsWith('/data/')) return event.respondWith(staleWhileRevalidate(event, req, DATA));
    if (path.startsWith('/pagefind/')) {
      // 入口文件不带哈希，每次部署都会变；其余分片带哈希
      const entry = /\/pagefind(\.js|-entry\.json|-worker\.js)$|\.pagefind$/.test(path);
      // 入口文件的网址带 ?ts= 参数，缓存时去掉，没网时才找得到
      return event.respondWith(entry ? networkFirst(event, req, SEARCH, path) : cacheFirst(req, SEARCH));
    }
    return;
  }
  if (url.hostname === 'fonts.googleapis.com') return event.respondWith(staleWhileRevalidate(event, req, FONTS));
  if (url.hostname === 'fonts.gstatic.com') return event.respondWith(cacheFirst(req, FONTS));
});

/** 下载最新的首页（外壳）和它用到的脚本、样式；网站更新过的话，删掉旧版本的脚本 */
async function refreshShell() {
  const res = await fetch('/', { cache: 'no-cache' });
  if (!res.ok || res.redirected) return;
  const html = await res.clone().text();
  const pages = await caches.open(PAGES);
  const old = await pages.match('/');
  const changed = !old || (await old.text()) !== html;
  const assets = await caches.open(ASSETS);
  const keep = assetsIn(html);
  await assets.addAll(keep);
  await pages.put('/', res);
  if (changed) {
    // 新版本：旧的脚本和样式（包括懒加载的分块，用到时会重新下载）都删掉
    for (const req of await assets.keys()) if (!keep.includes(new URL(req.url).pathname)) await assets.delete(req);
  }
  await (await caches.open(DATA)).addAll(['/data/books.json', '/data/translations.json', '/data/commentaries/index.json']);
}

let shellRefreshed = false;

function assetsIn(html) {
  return [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];
}

async function page(event) {
  const cache = await caches.open(PAGES);
  const shell = cache.match('/');
  const network = fetch(event.request).then((res) => {
    if (!shellRefreshed && res.ok) {
      shellRefreshed = true;
      event.waitUntil(refreshShell().catch(() => (shellRefreshed = false)));
    }
    return res;
  });
  event.waitUntil(network.catch(() => undefined));
  try {
    // 网络太慢（超过 NETWORK_TIMEOUT）且有外壳时，先用外壳
    return await Promise.race([
      network,
      new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT)).then(async () => (await shell) || network),
    ]);
  } catch {
    const hit = await shell;
    if (hit) return hit;
    return new Response('<!doctype html><meta charset="utf-8"><title>离线</title><p style="font:16px serif;padding:2em">没有网络连接，这一页还没有离线保存。连上网后再试。</p>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

/** 先走网络；网络失败，或超过 NETWORK_TIMEOUT 还没回应且有缓存时，用缓存 */
async function networkFirst(event, req, cacheName, key = req) {
  const cache = await caches.open(cacheName);
  const network = fetch(req).then((res) => {
    if (res.ok && !res.redirected) cache.put(key, res.clone());
    return res;
  });
  event.waitUntil(network.catch(() => undefined));
  const cached = cache.match(key);
  try {
    return await Promise.race([
      network,
      new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT)).then(async () => (await cached) || network),
    ]);
  } catch (err) {
    const hit = await cached;
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(event, req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const network = fetch(req).then((res) => {
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  });
  if (hit) {
    event.waitUntil(network.catch(() => undefined));
    return hit;
  }
  return network;
}
