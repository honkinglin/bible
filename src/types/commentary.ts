export interface LocalizedText {
  zh: string;
  en: string;
}

export interface QAItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
  relatedVerses?: number[];
  tag?: LocalizedText;
}

export interface HighlightItem {
  id: string;
  verses: number[];
  title: LocalizedText;
  note: LocalizedText;
  badge?: LocalizedText;
}

export interface VerseNoteItem {
  verse: number;
  word?: string;
  note: LocalizedText;
}

/** 对应 scripts/lib/commentary.ts 里的 CommentaryFile，改结构时两边一起改 */
export interface ChapterCommentary {
  bookId: string;
  chapter: number;
  generatedBy?: { model: string; date: string; guidelines: string };
  title: LocalizedText;
  subtitle?: LocalizedText;
  funOverview: LocalizedText;
  readingTime?: string;
  qaList: QAItem[];
  keyHighlights: HighlightItem[];
  verseNotes?: VerseNoteItem[];
  lifeTakeaway: LocalizedText;
}
