/**
 * 用本机的 Google Chrome（无界面模式）把 scripts/icons/icon.html 截图成 public/icons/ 下的应用图标。
 *   npm run icons
 * 不在 Mac 上时用 CHROME=/path/to/chrome npm run icons 指定浏览器。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) {
  console.error(`✗ 找不到 Chrome：${chrome}\n  用 CHROME=/path/to/chrome npm run icons 指定`);
  process.exit(1);
}

// any：带圆角的普通图标；maskable：安卓会裁成圆形等形状，图案要留更多边距；apple：iOS 自己加圆角
const icons = [
  { file: 'icon-192.png', size: 192, pad: 0.2, radius: 0.22 },
  { file: 'icon-512.png', size: 512, pad: 0.2, radius: 0.22 },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.28, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, pad: 0.2, radius: 0 },
];

const profile = mkdtempSync(join(tmpdir(), 'icon-chrome-'));
const page = pathToFileURL(resolve('scripts/icons/icon.html')).href;
for (const { file, size, pad, radius } of icons) {
  const out = resolve('public/icons', file);
  execFileSync(
    chrome,
    [
      '--headless=new',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      `--window-size=${size},${size}`,
      '--virtual-time-budget=2000',
      `--screenshot=${out}`,
      `${page}?size=${size}&pad=${pad}&radius=${radius}`,
    ],
    { stdio: ['ignore', 'ignore', 'ignore'] },
  );
  console.log(`✓ ${out}`);
}
rmSync(profile, { recursive: true, force: true });
