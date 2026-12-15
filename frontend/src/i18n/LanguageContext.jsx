import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import {
  getSavedLanguage,
  saveLanguage,
  TRANSLATIONS,
  translateCategory,
  translateConfidence,
  translateFundingSource,
  translateInputSource,
  translateTransactionType
} from "./translations";
const LanguageContext = createContext(null);
function LanguageProvider({ children }) {
  const [savedInitial] = useState(() => getSavedLanguage());
  const [language, setLanguageState] = useState(() => savedInitial ?? "id");
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState(
    () => savedInitial !== null
  );
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
      document.title = language === "en" ? "Spendly \u2014 Daily Personal Finance Tracker" : "Spendly \u2014 Pencatat Keuangan Harian";
    }
  }, [language]);
  const setLanguage = useCallback((next) => {
    setLanguageState(next);
    setHasSelectedLanguage(true);
    saveLanguage(next);
  }, []);
  const selectInitialLanguage = useCallback((next) => {
    setLanguageState(next);
    setHasSelectedLanguage(true);
    saveLanguage(next);
  }, []);
  const value = useMemo(() => {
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
      tConfidence: (confidence) => translateConfidence(confidence, language)
    };
  }, [language, hasSelectedLanguage, setLanguage, selectInitialLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
export {
  LanguageProvider,
  useLanguage
};
