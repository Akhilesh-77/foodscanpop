import React, {useEffect, useState} from 'react';
import {Check, Globe, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {getLanguageMeta, SUPPORTED_LANGUAGES} from '../i18n/translations';

interface LanguageSelectorProps {
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({compact = false}) => {
  const {preferences, updatePreferences, t} = useApp();
  const [open, setOpen] = useState(false);

  const current = getLanguageMeta(preferences.language);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.chooseLanguage}
        title={t.chooseLanguage}
        className={
          compact
            ? 'pop-btn inline-flex h-10 items-center gap-1.5 bg-white dark:bg-[#272433] px-3 text-xs font-extrabold text-[#141414] dark:text-[#FAF7F0] cursor-pointer'
            : 'pop-btn inline-flex min-h-[42px] items-center gap-2 bg-white dark:bg-[#272433] px-3.5 py-2 text-xs font-extrabold text-[#141414] dark:text-[#FAF7F0] cursor-pointer'
        }
      >
        <Globe className="h-4 w-4 shrink-0 text-[#8B5CF6]" />
        <span className="truncate max-w-[92px]">{current.nativeName}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/75 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
        >
          <div
            className="pop-card relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FAF7F0] dark:bg-[#1D1B24] p-5 sm:p-6 text-[#141414] dark:text-[#FAF7F0]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-[#8B5CF6]" />
                <h2 id="lang-modal-title" className="font-display text-xl font-extrabold">
                  {t.chooseLanguage}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.close}
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#FAF7F0] bg-white dark:bg-[#272433] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = preferences.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      updatePreferences({language: lang.code});
                      setOpen(false);
                    }}
                    className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-2 text-left cursor-pointer ${
                      active
                        ? 'bg-[#FFE600] text-[#141414] shadow-[3px_3px_0px_#141414]'
                        : 'bg-white dark:bg-[#272433] hover:bg-[#FAF7F0] dark:hover:bg-[#312D40]'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1 text-sm font-extrabold">
                      <span className="truncate">{lang.nativeName}</span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        active ? 'text-[#141414]/75' : 'text-[#141414]/60 dark:text-[#FAF7F0]/60'
                      }`}
                    >
                      {lang.englishName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
