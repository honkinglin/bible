/**
 * PWA：注册 service worker（public/sw.js）、「安装到桌面」、下载全本经文离线阅读。
 */
import { useEffect, useState } from 'react';

/** 和 public/sw.js 里的 DATA 一致 */
const DATA_CACHE = 'data-v1';

export function registerServiceWorker() {
  // 本地开发不注册，免得缓存让改动看不到
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

// ---------- 安装到桌面 ----------

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  // 浏览器认为可以安装时会发这个事件；先存起来，等用户点按钮再弹出
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    notify();
  });
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iOS 不支持一键安装，只能在 Safari 里点「分享 → 添加到主屏幕」 */
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type InstallState = 'installed' | 'prompt' | 'ios' | 'unavailable';

export function useInstall(): { state: InstallState; install: () => Promise<void> } {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const state: InstallState = isStandalone() ? 'installed' : installEvent ? 'prompt' : isIos() ? 'ios' : 'unavailable';
  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    notify();
  };
  return { state, install };
}

// ---------- 下载全本经文 ----------

export const offlineSupported = () => typeof caches !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD;

/** 全本需要的文件：66 卷经文、书卷列表、译本信息，加上现有的全部解经 */
async function offlineFiles(): Promise<string[]> {
  const books: { id: string }[] = await (await fetch('/data/books.json')).json();
  const index: string[] | Record<string, unknown> = await (await fetch('/data/commentaries/index.json')).json();
  const chapters = Array.isArray(index) ? index : Object.keys(index);
  return [
    '/data/books.json',
    '/data/translations.json',
    '/data/commentaries/index.json',
    ...books.map((b) => `/data/bible/${b.id}.json`),
    ...chapters.map((c) => `/data/commentaries/${c}.json`),
  ];
}

/** 已经离线保存了多少卷经文（0–66） */
export async function offlineBookCount(): Promise<number> {
  if (!offlineSupported()) return 0;
  const cache = await caches.open(DATA_CACHE);
  const keys = await cache.keys();
  return keys.filter((k) => /\/data\/bible\/[^/]+\.json$/.test(new URL(k.url).pathname)).length;
}

/** 下载全部文件到缓存，onProgress(已完成, 总数) */
export async function downloadForOffline(onProgress: (done: number, total: number) => void): Promise<void> {
  const files = await offlineFiles();
  const cache = await caches.open(DATA_CACHE);
  let done = 0;
  onProgress(0, files.length);
  // 同时下载 6 个
  const queue = [...files];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      await cache.put(url, res);
      onProgress(++done, files.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}
