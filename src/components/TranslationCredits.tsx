import React from 'react';
import { TranslationMeta } from '../types/bible';

/** 译本的出处与授权（CC BY-SA 等授权要求必须显示版权声明） */
export const TranslationCredits: React.FC<{ translations: TranslationMeta[]; isZh: boolean }> = ({ translations, isZh }) => (
  <div className="space-y-3">
    {translations.map((t) => (
      <div key={t.id}>
        <div className="font-medium">
          {isZh ? t.nameZh : t.nameEn}（{t.short}）·{' '}
          {t.licenseUrl ? (
            <a href={t.licenseUrl} target="_blank" rel="noopener noreferrer license" className="underline hover:opacity-100">
              {t.license}
            </a>
          ) : t.license === 'Public Domain' ? (
            isZh ? '公有领域' : 'Public Domain'
          ) : (
            t.license
          )}
          {t.sourceUrl && (
            <>
              {' · '}
              <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:opacity-100">
                {isZh ? '来源' : 'Source'}
              </a>
            </>
          )}
        </div>
        {t.notice?.map((line, i) => <div key={i}>{line}</div>)}
      </div>
    ))}
  </div>
);
