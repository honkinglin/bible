import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BookMeta, ThemeMode } from '../types/bible';
import { fetchCommentaryIndex } from '../services/bibleService';

interface ChapterSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  book: BookMeta | null;
  currentChapter: number;
  onSelectChapter: (chapter: number) => void;
  uiLang: 'zh' | 'en';
  theme: ThemeMode;
}

export const ChapterSelectorModal: React.FC<ChapterSelectorModalProps> = ({
  isOpen,
  onClose,
  book,
  currentChapter,
  onSelectChapter,
  uiLang,
  theme
}) => {
  const [index, setIndex] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (isOpen) fetchCommentaryIndex().then(setIndex);
  }, [isOpen]);

  if (!isOpen || !book) return null;
  const isZh = uiLang === 'zh';

  const chapters = Array.from({ length: book.totalChapters }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className={`w-full max-w-xl max-h-[80vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden border ${
        theme === 'dark' 
          ? 'bg-neutral-900 border-neutral-800 text-stone-200' 
          : 'bg-[#faf8f5] border-stone-200 text-stone-800'
      }`}>
        <div className="p-4 border-b border-stone-200/50 flex items-center justify-between">
          <div>
            <div className="font-serif font-bold text-base">
              {isZh ? book.nameZh : book.nameEn}
            </div>
            <div className="text-xs opacity-60">
              {isZh ? `选择章节 (共 ${book.totalChapters} 章)` : `Select Chapter (1 - ${book.totalChapters})`}
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5 opacity-70" />
          </button>
        </div>

        <div className="px-5 pt-3 flex items-center gap-4 text-[11px] opacity-70">
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" />{isZh ? '已有解经' : 'Has notes'}</span>
        </div>
        <div className="p-5 overflow-y-auto flex-1 grid grid-cols-5 sm:grid-cols-8 gap-2">
          {chapters.map((ch) => {
            const isSelected = ch === currentChapter;
            const hasNotes = index.has(`${book.id}_${ch}`);
            return (
              <button
                key={ch}
                onClick={() => {
                  onSelectChapter(ch);
                  onClose();
                }}
                title={hasNotes ? (isZh ? '已有解经' : 'Has notes') : undefined}
                className={`relative aspect-square flex items-center justify-center rounded-xl font-mono text-sm font-semibold transition-all ${
                  isSelected
                    ? 'bg-sacred-600 text-white shadow-sm scale-105'
                    : theme === 'dark'
                    ? 'bg-neutral-800 hover:bg-neutral-700 text-stone-300'
                    : 'bg-white hover:bg-sacred-50 text-stone-700 border border-stone-200'
                }`}
              >
                {ch}
                {hasNotes && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
