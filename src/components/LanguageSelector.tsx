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
            ? 'inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer'
            : 'inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer'
        }
      >
        <Globe className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
        <span className="max-w-[92px] truncate">{current.nativeName}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="fs-card relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <Globe className="h-4 w-4" />
                </div>
                <h2 id="lang-modal-title" className="font-display text-lg font-bold">
                  {t.chooseLanguage}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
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
                    className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1 text-sm font-semibold">
                      <span className="truncate">{lang.nativeName}</span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                      )}
                    </span>
                    <span
                      className={`text-[11px] ${
                        active
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-slate-500 dark:text-slate-400'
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
