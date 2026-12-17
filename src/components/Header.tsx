import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Languages,
  Columns2,
  Sun,
  Moon,
  ScrollText,
  Sparkles,
  Type,
  List,
  SlidersHorizontal,
  Info,
  Search,
  CalendarCheck,
  Bookmark,
} from 'lucide-react';
import { BookMeta, ViewMode, ThemeMode, FontSize, TranslationMeta, UiLang } from '../types/bible';
import { PAGE_PATHS, navigate } from '../lib/router';
import { SOURCE_URL } from '../content/about';
import { GithubIcon } from './GithubIcon';
import { planProgress, usePlanState } from '../lib/readingPlan';
import { OfflineSettings } from './OfflineSettings';

interface HeaderProps {
  currentBook: BookMeta | null;
  currentChapter: number;
  translations: TranslationMeta[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  zhVersion: string;
  onZhVersionChange: (id: string) => void;
  enVersion: string;
  onEnVersionChange: (id: string) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  fontSize: FontSize;
  onFontSizeChange: (size: FontSize) => void;
  uiLang: UiLang;
  onUiLangChange: (lang: UiLang) => void;
  onOpenBookSelector: () => void;
  onOpenChapterSelector: () => void;
  showCommentary: boolean;
  onToggleCommentary: () => void;
  hasCommentary: boolean;
  /** 当前在「关于」页：隐藏解经开关 */
  isAbout?: boolean;
  /** 用来判断读经计划今天读完没有 */
  books: BookMeta[];
  onOpenSearch: () => void;
}

const FONT_SIZES: FontSize[] = ['sm', 'base', 'lg', 'xl'];
const THEMES: ThemeMode[] = ['parchment', 'light', 'dark'];

export const Header: React.FC<HeaderProps> = (props) => {
  const {
    currentBook,
    currentChapter,
    translations,
    viewMode,
    onViewModeChange,
    zhVersion,
    enVersion,
    theme,
    onThemeChange,
    fontSize,
    onFontSizeChange,
    uiLang,
    onUiLangChange,
    onOpenBookSelector,
    onOpenChapterSelector,
    showCommentary,
    onToggleCommentary,
    hasCommentary,
  } = props;
  // 有进行中的计划，且按日历今天该读的还没读完
  const plan = planProgress(usePlanState(), props.books);
  const planPending = !!plan && plan.nextDay >= 0 && plan.nextDay <= plan.today;
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';

  const zhShort = translations.find((t) => t.id === zhVersion)?.short ?? '';
  const enShort = translations.find((t) => t.id === enVersion)?.short ?? '';
  const versionBadge =
    viewMode === 'zh' ? zhShort : viewMode === 'en' ? enShort : [zhShort, enShort].filter(Boolean).join(' · ');

  const nextFontSize = () => onFontSizeChange(FONT_SIZES[(FONT_SIZES.indexOf(fontSize) + 1) % FONT_SIZES.length]);
  const nextTheme = () => onThemeChange(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);

  const themeIcon = (t: ThemeMode, cls = 'w-4 h-4') => {
    if (t === 'parchment') return <ScrollText className={`${cls} text-amber-700`} />;
    if (t === 'dark') return <Moon className={`${cls} text-indigo-400`} />;
    return <Sun className={`${cls} text-amber-500`} />;
  };

  const iconBtn = `p-2 rounded-lg border flex items-center justify-center transition-all ${
    isDark ? 'bg-neutral-800/80 border-neutral-700 hover:bg-neutral-700' : 'bg-white border-stone-200 hover:bg-stone-50'
  }`;

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
        isDark
          ? 'bg-[#1b1a18]/90 border-neutral-800 text-stone-200'
          : theme === 'parchment'
            ? 'bg-[#f7f3ec]/95 border-[#e5dcce] text-stone-800'
            : 'bg-white/90 border-slate-200 text-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* 品牌与书卷/章节选择 */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* 站标和站名都链接到首页；手机上顶栏放不下，只显示站标，把位置留给书卷名 */}
          <a
            href={PAGE_PATHS.home}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              navigate(PAGE_PATHS.home);
            }}
            className="flex items-center gap-2 sm:pr-2 sm:border-r border-stone-300/40 flex-shrink-0 rounded-lg"
            title={isZh ? '首页' : 'Home'}
            aria-label={isZh ? '圣经微光首页' : 'Bible Insights home'}
          >
            <span className="w-8 h-8 rounded-lg bg-sacred-600 flex items-center justify-center text-white shadow-sm font-serif font-bold text-base">
              Ω
            </span>
            <div className="hidden sm:block">
              <div className="font-serif font-bold text-sm tracking-wide flex items-center gap-1.5">
                {isZh ? '圣经微光' : 'Bible Insights'}
                {versionBadge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-sans font-medium">
                    {versionBadge}
                  </span>
                )}
              </div>
              <div className="text-[11px] opacity-60">{isZh ? '趣味解经 · 双语伴读' : 'Bilingual & Guided Study'}</div>
            </div>
          </a>

          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={onOpenBookSelector}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-sm font-medium transition-all shadow-sm border min-w-0 ${
                isDark
                  ? 'bg-neutral-800/80 border-neutral-700 hover:bg-neutral-700'
                  : 'bg-white/80 border-stone-200 hover:bg-white hover:border-sacred-600/30'
              }`}
            >
              <BookOpen className="w-4 h-4 text-sacred-600 flex-shrink-0" />
              <span className="font-serif font-semibold truncate">
                {currentBook ? (isZh ? currentBook.nameZh : currentBook.nameEn) : isZh ? '选择书卷' : 'Books'}
              </span>
              <ChevronDown className="hidden sm:block w-3.5 h-3.5 opacity-50 flex-shrink-0" />
            </button>

            {currentBook && (
            <button
              onClick={onOpenChapterSelector}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-all shadow-sm border flex-shrink-0 ${
                isDark
                  ? 'bg-neutral-800/80 border-neutral-700 hover:bg-neutral-700'
                  : 'bg-white/80 border-stone-200 hover:bg-white hover:border-sacred-600/30'
              }`}
            >
              {/* 手机上用短写法，给书卷名留位置 */}
              <span className="whitespace-nowrap">
                <span className="hidden sm:inline">{isZh ? '第 ' : 'Ch. '}</span>
                {currentChapter}
                {isZh ? ' 章' : ''}
              </span>
              <List className="hidden sm:block w-3.5 h-3.5 opacity-50" />
            </button>
            )}
          </div>
        </div>

        {/* 右侧工具 */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* 视图模式：双语 / 中文 / 英文（宽屏快捷切换） */}
          <div
            className={`hidden md:flex items-center p-0.5 rounded-lg border text-xs ${
              isDark ? 'bg-neutral-800/60 border-neutral-700' : 'bg-stone-100 border-stone-200'
            }`}
          >
            {(
              [
                ['bilingual', isZh ? '双语' : 'Bilingual'],
                ['zh', '中文'],
                ['en', 'EN'],
              ] as [ViewMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => onViewModeChange(mode)}
                className={`px-2 py-1 rounded transition-colors ${
                  viewMode === mode ? 'bg-sacred-600 text-white font-medium shadow-xs' : 'opacity-70 hover:opacity-100'
                }`}
              >
                {mode === 'bilingual' && <Columns2 className="w-3.5 h-3.5 inline mr-1" />}
                {label}
              </button>
            ))}
          </div>

          {/* 快捷按钮（平板及以上） */}
          <button onClick={nextFontSize} className={`hidden sm:flex ${iconBtn}`} title={isZh ? `字号: ${fontSize}` : `Font size: ${fontSize}`}>
            <Type className="w-4 h-4" />
          </button>
          <button onClick={nextTheme} className={`hidden sm:flex ${iconBtn}`} title={isZh ? `主题: ${theme}` : `Theme: ${theme}`}>
            {themeIcon(theme)}
          </button>
          <button
            onClick={() => onUiLangChange(isZh ? 'en' : 'zh')}
            className={`hidden sm:flex px-2.5 py-1.5 rounded-lg border text-xs font-medium items-center gap-1 transition-all ${
              isDark ? 'bg-neutral-800/80 border-neutral-700 hover:bg-neutral-700' : 'bg-white border-stone-200 hover:bg-stone-50'
            }`}
            title={isZh ? '切换界面语言为英文' : 'Switch UI to Chinese'}
          >
            <Languages className="w-3.5 h-3.5 text-sacred-600" />
            <span>{isZh ? '中/EN' : 'EN/中'}</span>
          </button>

          {/* 读经计划：今天还没读完时显示小红点 */}
          <a
            href={PAGE_PATHS.plan}
            onClick={(e) => {
              e.preventDefault();
              navigate(PAGE_PATHS.plan);
            }}
            className={`relative ${iconBtn}`}
            title={isZh ? '读经计划' : 'Reading plan'}
            aria-label={isZh ? '读经计划' : 'Reading plan'}
          >
            <CalendarCheck className="w-4 h-4" />
            {planPending && <span className="w-2 h-2 rounded-full bg-sacred-600 absolute top-1 right-1" />}
          </a>

          {/* 书签（手机上放在设置菜单里，页头留给书卷名） */}
          <a
            href={PAGE_PATHS.bookmarks}
            onClick={(e) => {
              e.preventDefault();
              navigate(PAGE_PATHS.bookmarks);
            }}
            className={`hidden sm:flex ${iconBtn}`}
            title={isZh ? '我的书签' : 'Bookmarks'}
            aria-label={isZh ? '我的书签' : 'Bookmarks'}
          >
            <Bookmark className="w-4 h-4" />
          </a>

          {/* 搜索（所有屏幕都显示） */}
          <button
            onClick={props.onOpenSearch}
            className={iconBtn}
            title={isZh ? '搜索经文和解经（/ 或 Ctrl+K）' : 'Search Scripture and notes (/ or Ctrl+K)'}
            aria-label={isZh ? '搜索' : 'Search'}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* 阅读设置：译本、视图、字号、主题、界面语言 */}
          <SettingsMenu {...props} iconBtn={iconBtn} themeIcon={themeIcon} />

          {/* 解经面板开关 */}
          {!props.isAbout && (
          <button
            onClick={onToggleCommentary}
            className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium transition-all shadow-sm ${
              showCommentary
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : isDark
                  ? 'bg-neutral-800 text-stone-300 hover:bg-neutral-700 border border-neutral-700'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
            }`}
            title={isZh ? '深度解经' : 'Insights'}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isZh ? '深度解经' : 'Insights'}</span>
            {hasCommentary && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5 animate-pulse" />
            )}
          </button>
          )}

          {/* 源代码（平板及以上；手机端在设置菜单里） */}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`hidden sm:flex ${iconBtn}`}
            title={isZh ? '在 GitHub 上查看源代码' : 'View source on GitHub'}
            aria-label="GitHub"
          >
            <GithubIcon className="w-4 h-4" />
          </a>
        </div>
      </div>
    </header>
  );
};

interface SettingsMenuProps extends HeaderProps {
  iconBtn: string;
  themeIcon: (t: ThemeMode, cls?: string) => React.ReactNode;
}

const SettingsMenu: React.FC<SettingsMenuProps> = ({
  translations,
  viewMode,
  onViewModeChange,
  zhVersion,
  onZhVersionChange,
  enVersion,
  onEnVersionChange,
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  uiLang,
  onUiLangChange,
  iconBtn,
  themeIcon,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isZh = uiLang === 'zh';
  const isDark = theme === 'dark';

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const zhOptions = translations.filter((t) => t.lang === 'zh');
  const enOptions = translations.filter((t) => t.lang === 'en');

  const segment = (active: boolean) =>
    `flex-1 px-2 py-1.5 rounded-md text-xs transition-colors ${
      active ? 'bg-sacred-600 text-white font-medium shadow-xs' : 'opacity-75 hover:opacity-100'
    }`;
  const track = `flex p-0.5 rounded-lg border ${isDark ? 'bg-neutral-800/60 border-neutral-700' : 'bg-stone-100 border-stone-200'}`;
  const select = `w-full text-sm py-1.5 px-2 rounded-lg border ${
    isDark ? 'bg-neutral-800 border-neutral-700 text-stone-200' : 'bg-white border-stone-200 text-stone-700'
  }`;
  const label = 'text-[11px] font-semibold uppercase tracking-wider opacity-60 mb-1.5';

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={iconBtn}
        title={isZh ? '阅读设置' : 'Reading settings'}
        aria-expanded={open}
      >
        <SlidersHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto p-4 rounded-2xl border shadow-xl space-y-4 z-40 ${
            isDark ? 'bg-neutral-900 border-neutral-700 text-stone-200' : 'bg-[#fdfbf8] border-stone-200 text-stone-800'
          }`}
        >
          <div>
            <div className={label}>{isZh ? '显示' : 'Display'}</div>
            <div className={track}>
              <button className={segment(viewMode === 'bilingual')} onClick={() => onViewModeChange('bilingual')}>
                {isZh ? '中英对照' : 'Bilingual'}
              </button>
              <button className={segment(viewMode === 'zh')} onClick={() => onViewModeChange('zh')}>
                中文
              </button>
              <button className={segment(viewMode === 'en')} onClick={() => onViewModeChange('en')}>
                English
              </button>
            </div>
          </div>

          {zhOptions.length > 0 && (
            <div>
              <div className={label}>{isZh ? '中文译本' : 'Chinese version'}</div>
              <select className={select} value={zhVersion} onChange={(e) => onZhVersionChange(e.target.value)}>
                {zhOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameZh}（{t.short}）
                  </option>
                ))}
              </select>
            </div>
          )}

          {enOptions.length > 0 && (
            <div>
              <div className={label}>{isZh ? '英文译本' : 'English version'}</div>
              <select className={select} value={enVersion} onChange={(e) => onEnVersionChange(e.target.value)}>
                {enOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameEn} ({t.short})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className={label}>{isZh ? '字号' : 'Font size'}</div>
            <div className={track}>
              {FONT_SIZES.map((s, i) => (
                <button key={s} className={segment(fontSize === s)} onClick={() => onFontSizeChange(s)}>
                  <span style={{ fontSize: `${12 + i * 2}px` }}>A</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className={label}>{isZh ? '主题' : 'Theme'}</div>
            <div className={track}>
              {THEMES.map((t) => (
                <button key={t} className={`${segment(theme === t)} flex items-center justify-center gap-1`} onClick={() => onThemeChange(t)}>
                  {themeIcon(t, 'w-3.5 h-3.5')}
                  {t === 'parchment' ? (isZh ? '羊皮纸' : 'Paper') : t === 'light' ? (isZh ? '白天' : 'Light') : isZh ? '夜间' : 'Dark'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className={label}>{isZh ? '界面语言' : 'Interface'}</div>
            <div className={track}>
              <button className={segment(uiLang === 'zh')} onClick={() => onUiLangChange('zh')}>
                简体中文
              </button>
              <button className={segment(uiLang === 'en')} onClick={() => onUiLangChange('en')}>
                English
              </button>
            </div>
          </div>

          <OfflineSettings isZh={isZh} isDark={isDark} label={label} />

          <div className={`-mx-1 pt-2 border-t ${isDark ? 'border-neutral-700' : 'border-stone-200'}`}>
            <a
              href={PAGE_PATHS.bookmarks}
              onClick={(e) => {
                e.preventDefault();
                setOpen(false);
                navigate(PAGE_PATHS.bookmarks);
              }}
              className={`sm:hidden flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}
            >
              <Bookmark className="w-4 h-4 text-sacred-600" />
              {isZh ? '我的书签' : 'Bookmarks'}
            </a>
            <a
              href={PAGE_PATHS.about}
              onClick={(e) => {
                e.preventDefault();
                setOpen(false);
                navigate(PAGE_PATHS.about);
              }}
              className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}
            >
              <Info className="w-4 h-4 text-sacred-600" />
              {isZh ? '关于本站 · 信仰立场' : 'About · What we believe'}
            </a>
            <a
              href={SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors ${isDark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}
            >
              <GithubIcon className="w-4 h-4" />
              {isZh ? '源代码 · GitHub' : 'Source code · GitHub'}
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
