/**
 * 用本机的 Google Chrome（无界面模式）把 scripts/og/card.html 截图成 public/og.png（1200×630 分享卡片）。
 *   npm run og-image
 * 需要联网（卡片用 Google Fonts 的思源宋体 Noto Serif SC，SIL OFL 授权，可自由使用）。
 * 不在 Mac 上时用 CHROME=/path/to/chrome npm run og-image 指定浏览器。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) {
  console.error(`✗ 找不到 Chrome：${chrome}\n  用 CHROME=/path/to/chrome npm run og-image 指定`);
  process.exit(1);
}
const out = resolve('public/og.png');
// 用临时的浏览器配置，不碰你平时用的 Chrome 资料
const profile = mkdtempSync(join(tmpdir(), 'og-chrome-'));
execFileSync(
  chrome,
  [
    '--headless=new',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    '--virtual-time-budget=8000',
    `--screenshot=${out}`,
    pathToFileURL(resolve('scripts/og/card.html')).href,
  ],
  { stdio: ['ignore', 'ignore', 'ignore'] },
);
rmSync(profile, { recursive: true, force: true });
console.log(`✓ 已生成 ${out}`);
