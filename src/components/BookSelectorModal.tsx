import React, { useState, useMemo } from 'react';
import { X, Search, BookmarkCheck } from 'lucide-react';
import { BookMeta, ThemeMode } from '../types/bible';

interface BookSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  books: BookMeta[];
  currentBookId: string;
  onSelectBook: (book: BookMeta) => void;
  uiLang: 'zh' | 'en';
  theme: ThemeMode;
}

export const BookSelectorModal: React.FC<BookSelectorModalProps> = ({
  isOpen,
  onClose,
  books,
  currentBookId,
  onSelectBook,
  uiLang,
  theme
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'OT' | 'NT'>('all');
  const isZh = uiLang === 'zh';

  const filteredBooks = useMemo(() => {
    return books.filter(b => {
      const matchTab = activeTab === 'all' || b.testament === activeTab;
      const term = searchTerm.trim().toLowerCase();
      if (!term) return matchTab;

      const matchSearch =
        b.nameZh.toLowerCase().includes(term) ||
        b.shortZh.toLowerCase().includes(term) ||
        b.nameEn.toLowerCase().includes(term) ||
        b.shortEn.toLowerCase().includes(term) ||
        b.categoryZh.toLowerCase().includes(term) ||
        b.categoryEn.toLowerCase().includes(term);

      return matchTab && matchSearch;
    });
  }, [books, activeTab, searchTerm]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className={`w-full max-w-3xl max-h-[85vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden border ${
        theme === 'dark' 
          ? 'bg-neutral-900 border-neutral-800 text-stone-200' 
          : 'bg-[#faf8f5] border-stone-200 text-stone-800'
      }`}>
        {/* Header */}
        <div className="p-4 border-b border-stone-200/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-serif font-bold text-lg">
              {isZh ? '选择圣经书卷' : 'Select a Book'}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-sacred-100 text-sacred-700 font-sans">
              66 {isZh ? '卷全' : 'Books'}
            </span>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5 opacity-70" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="p-4 space-y-3 border-b border-stone-200/40">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-40" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isZh ? '搜索书卷名，例如: 创世记、罗马书、Genesis...' : 'Search books, e.g. Genesis, Matthew...'}
              className={`w-full pl-9 pr-4 py-2 text-sm rounded-xl border focus:outline-none transition-colors ${
                theme === 'dark' 
                  ? 'bg-neutral-800 border-neutral-700 focus:border-sacred-600' 
                  : 'bg-white border-stone-200 focus:border-sacred-600'
              }`}
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                activeTab === 'all'
                  ? 'bg-sacred-600 text-white'
                  : 'bg-stone-200/50 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {isZh ? '全部 (66)' : 'All (66)'}
            </button>
            <button
              onClick={() => setActiveTab('OT')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                activeTab === 'OT'
                  ? 'bg-sacred-600 text-white'
                  : 'bg-stone-200/50 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {isZh ? '旧约 (39)' : 'Old Testament (39)'}
            </button>
            <button
              onClick={() => setActiveTab('NT')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                activeTab === 'NT'
                  ? 'bg-sacred-600 text-white'
                  : 'bg-stone-200/50 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {isZh ? '新约 (27)' : 'New Testament (27)'}
            </button>
          </div>
        </div>

        {/* Books Grid */}
        <div className="p-4 overflow-y-auto flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {filteredBooks.map((b) => {
            const isSelected = b.id === currentBookId;
            return (
              <button
                key={b.id}
                onClick={() => {
                  onSelectBook(b);
                  onClose();
                }}
                className={`p-3 rounded-xl text-left border transition-all flex flex-col justify-between group ${
                  isSelected
                    ? 'border-sacred-600 bg-sacred-50/50 ring-1 ring-sacred-600'
                    : theme === 'dark'
                    ? 'border-neutral-800 bg-neutral-800/40 hover:border-neutral-600 hover:bg-neutral-800'
                    : 'border-stone-200/80 bg-white hover:border-stone-300 hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-sacred-600">
                      {isZh ? b.categoryZh : b.categoryEn}
                    </span>
                    {isSelected && <BookmarkCheck className="w-3.5 h-3.5 text-sacred-600" />}
                  </div>
                  <div className="font-serif font-bold text-sm leading-tight text-stone-900 group-hover:text-sacred-600 transition-colors">
                    {isZh ? b.nameZh : b.nameEn}
                  </div>
                  <div className="text-xs opacity-60 mt-0.5 truncate">
                    {isZh ? b.nameEn : b.nameZh}
                  </div>
                </div>

                <div className="text-[11px] opacity-40 mt-2 font-mono">
                  {b.totalChapters} {isZh ? '章' : 'chs'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
