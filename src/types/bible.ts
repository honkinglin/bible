export type Testament = 'OT' | 'NT';

export interface BookMeta {
  id: string;
  order: number;
  nameZh: string;
  shortZh: string;
  nameEn: string;
  shortEn: string;
  testament: Testament;
  categoryZh: string;
  categoryEn: string;
  totalChapters: number;
}

/** 译本 id，例如 zh_cuv / en_bsb，对应 public/data/translations.json */
export type TranslationId = string;

export interface TranslationMeta {
  id: TranslationId;
  lang: 'zh' | 'en';
  short: string;
  nameZh: string;
  nameEn: string;
  license: string;
  licensed: boolean;
  licenseUrl?: string;
  sourceUrl?: string;
  /** 必须原样显示的版权声明（如 CC BY-SA 译本） */
  notice?: string[];
  /** 意译本常把相邻几节合成一段，缺的节其实在前一节里 */
  mergesVerses?: boolean;
}

/** 每节经文：verse 为节号，其余键为各译本 id 对应的经文 */
export interface VerseItem {
  verse: number;
  [translationId: string]: string | number;
}

export interface ChapterData {
  chapter: number;
  verses: VerseItem[];
}

export interface BookDetailData {
  book: BookMeta;
  chapters: ChapterData[];
}

export type ViewMode = 'bilingual' | 'zh' | 'en';
export type ThemeMode = 'light' | 'parchment' | 'dark';
export type FontSize = 'sm' | 'base' | 'lg' | 'xl';

export type UiLang = 'zh' | 'en';

export function verseText(item: VerseItem, translationId: TranslationId): string {
  const text = item[translationId];
  return typeof text === 'string' ? text : '';
}
