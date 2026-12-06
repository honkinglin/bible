/**
 * 经文分享图：在浏览器里用 canvas 画一张带经文、出处、网址和二维码的图片，不经过服务器。
 * 微信、朋友圈里图片上的链接点不了，所以加上二维码，长按就能打开这一节。
 */
import qrcode from 'qrcode-generator';

export type CardStyle = 'paper' | 'light' | 'night' | 'crimson';
export type CardRatio = 'square' | 'portrait' | 'story';

export const CARD_STYLES: { id: CardStyle; zh: string; en: string; swatch: string }[] = [
  { id: 'paper', zh: '羊皮纸', en: 'Paper', swatch: '#efe6d8' },
  { id: 'light', zh: '素白', en: 'White', swatch: '#ffffff' },
  { id: 'night', zh: '夜色', en: 'Night', swatch: '#1d1a17' },
  { id: 'crimson', zh: '绛红', en: 'Crimson', swatch: '#6d2e1f' },
];

export const CARD_RATIOS: { id: CardRatio; zh: string; en: string; height: number }[] = [
  { id: 'square', zh: '方形', en: 'Square', height: 1080 },
  { id: 'portrait', zh: '竖版', en: 'Portrait', height: 1350 },
  { id: 'story', zh: '全屏', en: 'Story', height: 1920 },
];

export interface ShareCardInput {
  /** 中文经文（可以为空） */
  zh: string;
  /** 英文经文（可以为空） */
  en: string;
  refZh: string;
  refEn: string;
  /** 译本署名，每项一行 */
  credits: string[];
  /** 二维码指向的完整网址 */
  url: string;
  /** 图片上显示的网址（不带 https://） */
  displayUrl: string;
  /** 二维码旁边的提示 */
  qrHint: string;
  style: CardStyle;
  ratio: CardRatio;
}

interface Palette {
  bg: [string, string];
  glow: string;
  text: string;
  muted: string;
  accent: string;
}

const PALETTES: Record<CardStyle, Palette> = {
  paper: { bg: ['#f8f4ec', '#ece2d2'], glow: 'rgba(255,214,140,0.55)', text: '#382f24', muted: '#7a6a58', accent: '#a34832' },
  light: { bg: ['#ffffff', '#f6f3ee'], glow: 'rgba(255,226,170,0.35)', text: '#1f2937', muted: '#6b6560', accent: '#a34832' },
  night: { bg: ['#1f1c19', '#121110'], glow: 'rgba(242,200,121,0.16)', text: '#ece6dc', muted: '#a39a8e', accent: '#e3b46a' },
  crimson: { bg: ['#7a3424', '#4a1d13'], glow: 'rgba(255,200,140,0.22)', text: '#fbf3e6', muted: 'rgba(251,243,230,0.68)', accent: '#f2c879' },
};

const ZH_FONT = '"Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif';
const EN_FONT = 'Georgia, "Times New Roman", serif';
const W = 1080;
const PAD = 96;

/** 不能出现在行首 / 行尾的标点 */
const NO_START = new Set('，。、；：？！）」』》〉”’…—,.;:!?)]');
const NO_END = new Set('（「『《〈“‘([');

/** 按宽度断行：中文逐字，英文按单词，并避免标点出现在行首 */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const tokens = text.match(/[^\s⺀-鿿＀-￯　-〿“”‘’]+\s*|\s+|./gu) ?? [];
  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    if (!line && !token.trim()) continue;
    const test = line + token;
    if (!line || ctx.measureText(test.trimEnd()).width <= maxWidth || NO_START.has(token)) {
      line = test;
      continue;
    }
    const last = line.slice(-1);
    if (NO_END.has(last) && line.length > 1) {
      lines.push(line.slice(0, -1).trimEnd());
      line = last + token.trimStart();
    } else {
      lines.push(line.trimEnd());
      line = token.trimStart();
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

interface Block {
  lines: string[];
  font: string;
  size: number;
  lineHeight: number;
  color: string;
}

/** 等网页字体（思源宋体）下载好再画；网络慢或被墙时最多等 2.5 秒，之后用系统宋体 */
async function ensureFonts(text: string) {
  if (!document.fonts?.load) return;
  const load = Promise.all([
    document.fonts.load(`500 48px "Noto Serif SC"`, text || '经'),
    document.fonts.load(`700 36px "Noto Serif SC"`, '圣经微光约翰福音'),
  ]).catch(() => undefined);
  await Promise.race([load, new Promise((r) => setTimeout(r, 2500))]);
}

export async function renderShareCard(input: ShareCardInput): Promise<{ blob: Blob; overflow: boolean }> {
  const H = CARD_RATIOS.find((r) => r.id === input.ratio)!.height;
  const p = PALETTES[input.style];
  await ensureFonts(input.zh + input.refZh);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 背景：渐变 + 右上角一团柔光
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, p.bg[0]);
  bg.addColorStop(1, p.bg[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.82, H * 0.08, 0, W * 0.82, H * 0.08, W * 0.55);
  glow.addColorStop(0, p.glow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 顶部：站名
  ctx.save();
  ctx.translate(PAD, PAD - 6);
  ctx.scale(1.9, 1.9);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D('M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5'));
  ctx.restore();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.text;
  ctx.font = `700 34px ${ZH_FONT}`;
  ctx.fillText('圣经微光', PAD + 66, PAD + 17);
  const brandW = ctx.measureText('圣经微光').width;
  ctx.fillStyle = p.muted;
  ctx.font = `26px ${EN_FONT}`;
  ctx.fillText('Bible Insights', PAD + 66 + brandW + 18, PAD + 19);

  // 底部：署名、网址、二维码
  const qrSize = input.ratio === 'square' ? 150 : 176;
  const footerTop = H - PAD - qrSize;
  drawQr(ctx, input.url, W - PAD - qrSize, footerTop, qrSize);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = p.muted;
  ctx.font = `24px ${ZH_FONT}`;
  const footLines = [...input.credits, input.displayUrl];
  footLines.forEach((t, i) => ctx.fillText(t, PAD, H - PAD - (footLines.length - 1 - i) * 36 - 4, W - PAD * 2 - qrSize - 32));
  ctx.font = `22px ${ZH_FONT}`;
  ctx.fillText(input.qrHint, PAD, footerTop + 20, W - PAD * 2 - qrSize - 32);

  // 中间：经文。从大号字开始，放不下就逐步缩小
  const top = PAD + 130;
  const bottom = footerTop - 64;
  const maxW = W - PAD * 2;
  const refH = 96;
  const hasZh = !!input.zh.trim();
  const hasEn = !!input.en.trim();
  const maxSize = input.ratio === 'square' ? 60 : 66;

  let blocks: Block[] = [];
  let overflow = false;
  for (let size = maxSize; size >= 26; size -= 2) {
    blocks = [];
    if (hasZh) {
      ctx.font = `500 ${size}px ${ZH_FONT}`;
      blocks.push({ lines: wrapText(ctx, input.zh, maxW), font: ctx.font, size, lineHeight: 1.72, color: p.text });
    }
    if (hasEn) {
      const enSize = hasZh ? Math.max(26, Math.round(size * 0.58)) : Math.round(size * 0.82);
      ctx.font = `${hasZh ? 'italic ' : ''}${enSize}px ${EN_FONT}`;
      blocks.push({ lines: wrapText(ctx, input.en, maxW), font: ctx.font, size: enSize, lineHeight: 1.55, color: hasZh ? p.muted : p.text });
    }
    if (heightOf(blocks) + refH <= bottom - top) break;
    if (size <= 26) overflow = true;
  }

  // 实在放不下：截掉多出来的行
  if (overflow) {
    for (const b of blocks.slice().reverse()) {
      while (b.lines.length > 1 && heightOf(blocks) + refH > bottom - top) b.lines.pop();
      b.lines[b.lines.length - 1] = b.lines[b.lines.length - 1].replace(/.$/u, '…');
      if (heightOf(blocks) + refH <= bottom - top) break;
    }
  }

  // 整段在中间区域垂直居中，稍微偏上
  const contentH = heightOf(blocks) + refH;
  let y = top + Math.max(0, (bottom - top - contentH) * 0.42);

  // 大引号装饰
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = 0.18;
  ctx.font = `700 220px ${EN_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('“', PAD - 24, y + 120);
  ctx.globalAlpha = 1;

  blocks.forEach((b, i) => {
    if (i > 0) y += blocks[i - 1].size * 0.9;
    ctx.font = b.font;
    ctx.fillStyle = b.color;
    ctx.textBaseline = 'top';
    for (const line of b.lines) {
      ctx.fillText(line, PAD, y + (b.size * b.lineHeight - b.size) / 2);
      y += b.size * b.lineHeight;
    }
  });

  // 出处
  y += 44;
  ctx.fillStyle = p.accent;
  ctx.fillRect(PAD, y + 20, 44, 4);
  ctx.textBaseline = 'middle';
  ctx.font = `700 36px ${ZH_FONT}`;
  const refZh = hasZh || !input.refEn ? input.refZh : input.refEn;
  ctx.fillText(refZh, PAD + 64, y + 22);
  if (hasZh && input.refEn) {
    const w = ctx.measureText(refZh).width;
    ctx.fillStyle = p.muted;
    ctx.font = `28px ${EN_FONT}`;
    ctx.fillText(input.refEn, PAD + 64 + w + 20, y + 24);
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  );
  return { blob, overflow };
}

function heightOf(blocks: Block[]): number {
  return blocks.reduce((h, b, i) => h + b.lines.length * b.size * b.lineHeight + (i > 0 ? blocks[i - 1].size * 0.9 : 0), 0);
}

/** 二维码画在白色圆角底板上，深色主题也能扫 */
function drawQr(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const margin = 12;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 14);
  ctx.fill();
  const cell = (size - margin * 2) / n;
  ctx.fillStyle = '#1f1a15';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) ctx.fillRect(x + margin + c * cell, y + margin + r * cell, Math.ceil(cell), Math.ceil(cell));
}
