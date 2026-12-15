import { useState } from 'react';
import { ArrowRight, Check, Globe, Wallet } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { Language } from '../types';

interface LanguageSelectorModalProps {
  onConfirm: (language: Language) => void;
}

export function LanguageSelectorModal({ onConfirm }: LanguageSelectorModalProps) {
  const { language, t } = useLanguage();
  const [selected, setSelected] = useState<Language>(language);

  return (
    <div
      data-testid="language-selector-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-selector-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="animate-page-enter w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        {/* Brand + Eyebrow */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Spendly
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-sky-300">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ID / EN</span>
          </span>
        </div>

        <h1
          id="language-selector-title"
          className="mt-5 text-xl font-bold tracking-tight text-slate-900 [text-wrap:balance] dark:text-white"
        >
          {t.languageModal.title}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {t.languageModal.subtitle}
        </p>

        {/* Language Option Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3">
          <button
            type="button"
            data-testid="lang-choice-id"
            onClick={() => setSelected('id')}
            aria-pressed={selected === 'id'}
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
              selected === 'id'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/25 dark:border-sky-400 dark:bg-blue-950/40 dark:ring-sky-400/25'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-xs font-bold tracking-wide text-blue-700 dark:bg-blue-950 dark:text-sky-300">
                ID
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Bahasa Indonesia
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Antarmuka, panduan interaktif, dan Tanya Spendly dalam bahasa Indonesia.
                </p>
              </div>
            </div>
            <span
              className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                selected === 'id'
                  ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            >
              {selected === 'id' && <Check className="h-3 w-3" aria-hidden="true" />}
            </span>
          </button>

          <button
            type="button"
            data-testid="lang-choice-en"
            onClick={() => setSelected('en')}
            aria-pressed={selected === 'en'}
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
              selected === 'en'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/25 dark:border-sky-400 dark:bg-blue-950/40 dark:ring-sky-400/25'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-xs font-bold tracking-wide text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                EN
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">English</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Full English interface, interactive walkthrough, and Ask Spendly responses.
                </p>
              </div>
            </div>
            <span
              className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                selected === 'en'
                  ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            >
              {selected === 'en' && <Check className="h-3 w-3" aria-hidden="true" />}
            </span>
          </button>
        </div>

        <button
          type="button"
          data-testid="lang-continue-btn"
          onClick={() => onConfirm(selected)}
          className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <span>{selected === 'en' ? 'Continue in English' : 'Lanjutkan dengan Bahasa Indonesia'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
