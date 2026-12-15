import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ConfidenceLevel,
  FundingSource,
  InputSource,
  Language,
  TransactionCategory,
  TransactionType,
} from '../types';
import {
  getSavedLanguage,
  saveLanguage,
  TRANSLATIONS,
  translateCategory,
  translateConfidence,
  translateFundingSource,
  translateInputSource,
  translateTransactionType,
  type TranslationDictionary,
} from './translations';

interface LanguageContextValue {
  language: Language;
  hasSelectedLanguage: boolean;
  setLanguage: (next: Language) => void;
  selectInitialLanguage: (next: Language) => void;
  t: TranslationDictionary;
  tCategory: (category: TransactionCategory | 'Semua') => string;
  tFunding: (source: FundingSource | 'Semua') => string;
  tType: (type: TransactionType | 'Semua') => string;
  tSource: (source: InputSource | 'Semua') => string;
  tConfidence: (confidence: ConfidenceLevel) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [savedInitial] = useState<Language | null>(() => getSavedLanguage());
  const [language, setLanguageState] = useState<Language>(() => savedInitial ?? 'id');
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState<boolean>(
    () => savedInitial !== null
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.title =
        language === 'en'
          ? 'Spendly — Daily Personal Finance Tracker'
          : 'Spendly — Pencatat Keuangan Harian';
    }
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    setHasSelectedLanguage(true);
    saveLanguage(next);
  }, []);

  const selectInitialLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    setHasSelectedLanguage(true);
    saveLanguage(next);
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const t = TRANSLATIONS[language];
    return {
      language,
      hasSelectedLanguage,
      setLanguage,
      selectInitialLanguage,
      t,
      tCategory: (category) => translateCategory(category, language),
      tFunding: (source) => translateFundingSource(source, language),
      tType: (type) => translateTransactionType(type, language),
      tSource: (source) => translateInputSource(source, language),
      tConfidence: (confidence) => translateConfidence(confidence, language),
    };
  }, [language, hasSelectedLanguage, setLanguage, selectInitialLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
