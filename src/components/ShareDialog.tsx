import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Minus, Plus, Share2, X } from 'lucide-react';
import type { BookMeta, ChapterData, ThemeMode, TranslationMeta, UiLang, ViewMode } from '../types/bible';
import { verseText } from '../types/bible';
import { buildPath } from '../lib/router';
import { CARD_RATIOS, CARD_STYLES, renderShareCard, type CardRatio, type CardStyle } from '../lib/shareImage';

export interface ShareDialogProps {
  book: BookMeta;
  chapterData: ChapterData;
  startVerse: number;
  translations: TranslationMeta[];
  zhVersion: string;
  enVersion: string;
  viewMode: ViewMode;
  hasCommentary: boolean;
  uiLang: UiLang;
  theme: ThemeMode;
  onClose: () => void;
}

/** 一张图最多放几节 */
const MAX_VERSES = 8;

const DEFAULT_STYLE: Record<ThemeMode, CardStyle> = { parchment: 'paper', light: 'light', dark: 'night' };

const ShareDialog: React.FC<ShareDialogProps> = ({
  book,
  chapterData,
  startVerse,
  translations,
  zhVersion,
  enVersion,
  viewMode,
  hasCommentary,
  uiLang,
  theme,
  onClose,
}) => {
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';
  const lastVerse = chapterData.verses[chapterData.verses.length - 1]?.verse ?? startVerse;
  const [endVerse, setEndVerse] = useState(startVerse);
  const [style, setStyle] = useState<CardStyle>(DEFAULT_STYLE[theme]);
  const [ratio, setRatio] = useState<CardRatio>('portrait');
  const [mode, setMode] = useState<ViewMode>(viewMode);
  const [image, setImage] = useState<{ blob: Blob; url: string; overflow: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const card = useMemo(() => {
    const verses = chapterData.verses.filter((v) => v.verse >= startVerse && v.verse <= endVerse);
    const join = (id: string) =>
      verses
        .map((v) => verseText(v, id).replace(/[[\]]/g, '').trim())
        .filter(Boolean)
        .join(id.startsWith('zh') ? '' : ' ');
    const range = endVerse > startVerse ? `${startVerse}–${endVerse}` : `${startVerse}`;
    const ref = `${chapterData.chapter}:${range}`;
    const zhMeta = translations.find((t) => t.id === zhVersion);
    const enMeta = translations.find((t) => t.id === enVersion);
    const credit = (t?: TranslationMeta) => (!t ? '' : t.license.startsWith('CC') ? `${t.short}（© Biblica · ${t.license}）` : t.short);
    const credits = [mode !== 'en' ? credit(zhMeta) : '', mode !== 'zh' ? credit(enMeta) : ''].filter(Boolean).join(' · ');
    const path = buildPath(book.id, chapterData.chapter, startVerse);
    return {
      zh: mode !== 'en' ? balanceQuotes(join(zhVersion)) : '',
      en: mode !== 'zh' ? balanceQuotes(join(enVersion)) : '',
      refZh: `${book.nameZh} ${ref}`,
      refEn: `${book.nameEn} ${ref}`,
      credits: credits ? [credits] : [],
      url: `${window.location.origin}${path}`,
      displayUrl: `${window.location.host}${path}`,
      qrHint: hasCommentary ? '长按识别二维码，读这一章的解经' : '长按识别二维码，打开这段经文',
      fileName: `${book.id}-${chapterData.chapter}-${range.replace('–', '-')}.png`,
      shareText: `${mode === 'en' ? `${book.nameEn} ${ref}` : `${book.nameZh} ${ref}`} · 圣经微光`,
    };
  }, [book, chapterData, startVerse, endVerse, translations, zhVersion, enVersion, mode, hasCommentary]);

  // 选项一变就重画
  useEffect(() => {
    let cancelled = false;
    let url = '';
    setFailed(false);
    renderShareCard({ ...card, style, ratio })
      .then(({ blob, overflow }) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url, overflow });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card, style, ratio]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const file = image ? new File([image.blob], card.fileName, { type: 'image/png' }) : null;
  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write && !canShareFile;

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: `${card.shareText} ${card.url}` });
    } catch {
      /* 用户取消分享 */
    }
  };

  const save = () => {
    if (!image) return;
    const a = document.createElement('a');
    a.href = image.url;
    a.download = card.fileName;
    a.click();
  };

  const copy = async () => {
    if (!image) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image.blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 浏览器不允许时什么也不做 */
    }
  };

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
      active
        ? 'bg-sacred-600 border-sacred-600 text-white'
        : isDark
          ? 'border-neutral-700 hover:bg-neutral-800'
          : 'border-stone-300 hover:bg-stone-100'
    }`;
  const label = 'text-[11px] font-bold uppercase tracking-wider opacity-50 mb-2';
  const stepBtn = `p-1.5 rounded-lg border disabled:opacity-30 ${isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 hover:bg-stone-100'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isZh ? '生成分享图' : 'Share as image'}
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border ${
          isDark ? 'bg-neutral-900 border-neutral-800 text-stone-200' : 'bg-[#fdfbf8] border-stone-200 text-stone-800'
        }`}
      >
        <div className={`flex items-center justify-between px-5 h-14 border-b flex-shrink-0 ${isDark ? 'border-neutral-800' : 'border-stone-200'}`}>
          <h2 className="font-serif font-bold">{isZh ? '分享经文图片' : 'Share as image'}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-stone-200/50" aria-label={isZh ? '关闭' : 'Close'}>
            <X className="w-5 h-5 opacity-60" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto sm:overflow-hidden flex flex-col sm:flex-row">
          {/* 预览：手机上也可以直接长按图片保存 */}
          <div className={`sm:w-[55%] flex items-center justify-center p-5 ${isDark ? 'bg-black/30' : 'bg-stone-100/70'}`}>
            {failed ? (
              <p className="text-sm opacity-60">{isZh ? '图片生成失败，请换个浏览器再试。' : 'Could not create the image.'}</p>
            ) : image ? (
              <img
                src={image.url}
                alt={card.refZh}
                className="max-h-[42vh] sm:max-h-[66vh] w-auto max-w-full rounded-lg shadow-lg"
              />
            ) : (
              <Loader2 className="w-7 h-7 animate-spin opacity-40" />
            )}
          </div>

          {/* 选项 */}
          <div className="sm:w-[45%] p-5 space-y-5 sm:overflow-y-auto">
            <div>
              <p className={label}>{isZh ? '经文' : 'Verses'}</p>
              <div className="flex items-center gap-2">
                <span className="font-serif text-sm flex-1">
                  {book.nameZh} {chapterData.chapter}:{startVerse}
                  {endVerse > startVerse ? `–${endVerse}` : ''}
                </span>
                <button className={stepBtn} disabled={endVerse <= startVerse} onClick={() => setEndVerse((v) => v - 1)} aria-label={isZh ? '少一节' : 'One verse less'}>
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  className={stepBtn}
                  disabled={endVerse >= lastVerse || endVerse - startVerse + 1 >= MAX_VERSES}
                  onClick={() => setEndVerse((v) => v + 1)}
                  aria-label={isZh ? '多一节' : 'One more verse'}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <p className={label}>{isZh ? '语言' : 'Language'}</p>
              <div className="flex gap-2">
                {(['bilingual', 'zh', 'en'] as ViewMode[]).map((m) => (
                  <button key={m} className={chip(mode === m)} onClick={() => setMode(m)}>
                    {m === 'bilingual' ? (isZh ? '中英' : 'Both') : m === 'zh' ? '中文' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={label}>{isZh ? '样式' : 'Style'}</p>
              <div className="flex flex-wrap gap-2">
                {CARD_STYLES.map((s) => (
                  <button key={s.id} className={`${chip(style === s.id)} inline-flex items-center gap-1.5`} onClick={() => setStyle(s.id)}>
                    <span className="w-3 h-3 rounded-full border border-black/15" style={{ background: s.swatch }} />
                    {isZh ? s.zh : s.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={label}>{isZh ? '尺寸' : 'Size'}</p>
              <div className="flex gap-2">
                {CARD_RATIOS.map((r) => (
                  <button key={r.id} className={chip(ratio === r.id)} onClick={() => setRatio(r.id)}>
                    {isZh ? r.zh : r.en}
                  </button>
                ))}
              </div>
            </div>

            {image?.overflow && (
              <p className="text-xs text-amber-700">
                {isZh ? '经文太长，图片里放不下全部。可以少选几节，或换成「全屏」尺寸。' : 'Too long to fit. Choose fewer verses or the Story size.'}
              </p>
            )}

            <p className="text-[11px] opacity-50 sm:hidden">{isZh ? '在微信里打开时，可以长按上面的图片保存或转发。' : 'In WeChat, long-press the image to save or forward it.'}</p>

            {/* 手机上按钮固定在底部，不用滚动就能点到 */}
            <div
              className={`sticky bottom-0 -mx-5 px-5 py-3 border-t flex flex-wrap gap-2 sm:static sm:mx-0 sm:px-0 sm:py-0 sm:pt-1 sm:border-0 ${
                isDark ? 'bg-neutral-900 border-neutral-800' : 'bg-[#fdfbf8] border-stone-200'
              }`}
            >
              {canShareFile && (
                <button onClick={share} disabled={!image} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sacred-600 hover:bg-sacred-700 text-white text-sm font-medium">
                  <Share2 className="w-4 h-4" />
                  {isZh ? '分享' : 'Share'}
                </button>
              )}
              <button
                onClick={save}
                disabled={!image}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium ${
                  canShareFile
                    ? isDark
                      ? 'border border-neutral-700 hover:bg-neutral-800'
                      : 'border border-stone-300 hover:bg-stone-100'
                    : 'bg-sacred-600 hover:bg-sacred-700 text-white'
                }`}
              >
                <Download className="w-4 h-4" />
                {isZh ? '保存图片' : 'Save image'}
              </button>
              {canCopy && (
                <button
                  onClick={copy}
                  disabled={!image}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border ${
                    isDark ? 'border-neutral-700 hover:bg-neutral-800' : 'border-stone-300 hover:bg-stone-100'
                  }`}
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  {copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制图片' : 'Copy image'}
                </button>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 节选出来的经文常常只有半个引号（引语从前几节开始，或到后几节才结束），
 * 去掉没有配对的引号，图片上看起来更整齐。
 */
function balanceQuotes(text: string): string {
  const pairs: Record<string, string> = { '「': '」', '『': '』', '“': '”', '‘': '’' };
  const closers = new Set(Object.values(pairs));
  const drop = new Set<number>();
  const stack: { ch: string; i: number }[] = [];
  [...text].forEach((ch, i) => {
    if (pairs[ch]) stack.push({ ch, i });
    else if (closers.has(ch)) {
      // 英文的 ’ 也用作撇号（God’s），只在前面有对应的 ‘ 时才当作引号
      const top = stack[stack.length - 1];
      if (top && pairs[top.ch] === ch) stack.pop();
      else if (ch !== '’') drop.add(i);
    }
  });
  stack.forEach(({ i }) => drop.add(i));
  return [...text]
    .filter((_, i) => !drop.has(i))
    .join('')
    .replace(/^[\s\u3000]+/, '');
}

export default ShareDialog;
