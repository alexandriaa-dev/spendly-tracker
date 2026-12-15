import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { AuthScreen } from "./components/AuthScreen";
import { SidebarNav } from "./components/SidebarNav";
import { DashboardPage } from "./components/DashboardPage";
import { CapturePage } from "./components/CapturePage";
import { HistoryPage } from "./components/HistoryPage";
import { AnalyticsPage } from "./components/AnalyticsPage";
import { AccountPage } from "./components/AccountPage";
import {
  EditTransactionModal
} from "./components/EditTransactionModal";
import { ConfirmClearModal } from "./components/ConfirmClearModal";
import { LoadingScreen } from "./components/LoadingScreen";
import { LanguageSelectorModal } from "./components/LanguageSelectorModal";
import { InteractiveTourOverlay } from "./components/InteractiveTourOverlay";
import { LanguageProvider, useLanguage } from "./i18n/LanguageContext";
import { isDemoJudgeEmail, supabase } from "./lib/supabaseClient";
import { askSpendlyAnalytics, refreshWeeklySummaryAi } from "./services/spendlyApi";
import {
  clearAllUserTransactions,
  deleteUserTransaction,
  fetchUserTransactions,
  insertUserTransactions,
  updateUserTransaction,
  verifyUserTransaction
} from "./services/transactionsService";
import {
  hasSeenTutorial,
  loadAppPreferences,
  markTutorialSeen,
  saveAppPreferences
} from "./utils/appPreferences";
import {
  buildDetailedFinancialObservations,
  buildLocalSummaryInsight,
  computeCategoryBreakdown,
  computeDailySpending,
  computeFundingSourceBreakdown,
  computeKpiMetrics,
  computeSourceBreakdown,
  computeWeeklySummary,
  filterLast7DaysTransactions,
  filterTransactions,
  generateTransactionsCsv,
  getTodayIsoDate,
  normalizeExtractedTransactions,
  resolveUserDisplayName
} from "./utils/expenseLogic";
import { sortTransactionsNewestFirst } from "./utils/supabaseMapper";
import { createTourDummyTransactions, getTourHighlightSummary } from "./utils/tourData";
const STORAGE_KEY_THEME = "spendly_theme_v1";
const ROUTE_TO_PATH = {
  beranda: "/",
  catat: "/catat",
  riwayat: "/riwayat",
  analitik: "/analitik",
  akun: "/akun"
};
const DEFAULT_FILTERS = {
  search: "",
  type: "Semua",
  category: "Semua",
  source: "Semua",
  fundingSource: "Semua",
  onlyNeedsReview: false
};
function resolveRouteFromPathname(pathname) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/catat") return "catat";
  if (clean === "/riwayat") return "riwayat";
  if (clean === "/analitik") return "analitik";
  if (clean === "/akun") return "akun";
  return "beranda";
}
function loadInitialTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
  }
  return "light";
}
function AppContent() {
  const { language, hasSelectedLanguage, selectInitialLanguage, t } = useLanguage();
  const [activePage, setActivePage] = useState(
    () => resolveRouteFromPathname(window.location.pathname)
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState(() => loadInitialTheme());
  const [preferences, setPreferences] = useState(() => loadAppPreferences());
  const [bootMinElapsed, setBootMinElapsed] = useState(false);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authSyncPending, setAuthSyncPending] = useState(false);
  const [hasLoadedInitialUserData, setHasLoadedInitialUserData] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);
  const [dbError, setDbError] = useState(null);
  const [customAiInsight, setCustomAiInsight] = useState(null);
  const [latestExtractedIds, setLatestExtractedIds] = useState([]);
  const [latestSummary, setLatestSummary] = useState(null);
  const [weeklyAiSummary, setWeeklyAiSummary] = useState(null);
  const [weeklyAiLoading, setWeeklyAiLoading] = useState(false);
  const [weeklyAiError, setWeeklyAiError] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [editingTransactionId, setEditingTransactionId] = useState(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isTutorialActive, setIsTutorialActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const activeUserIdRef = useRef(null);
  const checkedTutorialUserIdRef = useRef(null);
  const dbLoadErrorRef = useRef(t.common.dbLoadError);
  dbLoadErrorRef.current = t.common.dbLoadError;
  useEffect(() => {
    const timer = window.setTimeout(() => setBootMinElapsed(true), 450);
    return () => window.clearTimeout(timer);
  }, []);
  const navigateTo = useCallback((page) => {
    setActivePage(page);
    const targetPath = ROUTE_TO_PATH[page];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ page }, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const resetUserScopedState = useCallback(() => {
    setTransactions([]);
    setCustomAiInsight(null);
    setLatestExtractedIds([]);
    setLatestSummary(null);
    setWeeklyAiSummary(null);
    setWeeklyAiError(null);
    setWeeklyAiLoading(false);
    setFilters(DEFAULT_FILTERS);
    setEditingTransactionId(null);
    setIsClearModalOpen(false);
    setIsTutorialActive(false);
    setTourStepIndex(0);
    setDbError(null);
  }, []);
  const loadTransactionsForUser = useCallback(async (userId) => {
    const startedAt = Date.now();
    setIsLoadingData(true);
    setDbError(null);
    try {
      const rows = await fetchUserTransactions(userId);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 350) {
        await new Promise((resolve) => window.setTimeout(resolve, 350 - elapsed));
      }
      if (activeUserIdRef.current !== userId) return;
      setTransactions(rows);
      setCustomAiInsight(null);
      if (checkedTutorialUserIdRef.current !== userId) {
        checkedTutorialUserIdRef.current = userId;
        if (rows.length === 0 && !hasSeenTutorial(userId)) {
          setActivePage("beranda");
          if (window.location.pathname !== "/") {
            window.history.replaceState({ page: "beranda" }, "", "/");
          }
          setTourStepIndex(0);
          setIsTutorialActive(true);
        }
      }
    } catch (err) {
      if (activeUserIdRef.current !== userId) return;
      setDbError(err instanceof Error ? err.message : dbLoadErrorRef.current);
    } finally {
      if (activeUserIdRef.current === userId) {
        setIsLoadingData(false);
        setHasLoadedInitialUserData(true);
        setAuthSyncPending(false);
      }
    }
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
    }
  }, [theme]);
  useEffect(() => {
    function handlePopState() {
      setActivePage(resolveRouteFromPathname(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  useEffect(() => {
    setWeeklyAiSummary(null);
    setWeeklyAiError(null);
  }, [language]);
  useEffect(() => {
    let isMounted = true;
    async function initAuth() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!isMounted) return;
        const initialSession = data.session ?? null;
        const initialUserId = initialSession?.user?.id ?? null;
        activeUserIdRef.current = initialUserId;
        setSession(initialSession);
        setAuthReady(true);
        if (initialUserId) {
          setHasLoadedInitialUserData(false);
          void loadTransactionsForUser(initialUserId);
        } else {
          setHasLoadedInitialUserData(true);
        }
      } catch {
        if (!isMounted) return;
        activeUserIdRef.current = null;
        setSession(null);
        setAuthReady(true);
        setHasLoadedInitialUserData(true);
      }
    }
    void initAuth();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      const prevUserId = activeUserIdRef.current;
      const nextUserId = nextSession?.user?.id ?? null;
      setSession(nextSession ?? null);
      setAuthReady(true);
      if (nextUserId !== prevUserId) {
        activeUserIdRef.current = nextUserId;
        checkedTutorialUserIdRef.current = null;
        resetUserScopedState();
        if (!nextUserId) {
          setIsLoadingData(false);
          setHasLoadedInitialUserData(true);
          setAuthSyncPending(false);
        } else {
          setHasLoadedInitialUserData(false);
          void loadTransactionsForUser(nextUserId);
        }
      }
    });
    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadTransactionsForUser, resetUserScopedState]);
  const activeTransactions = useMemo(
    () => isTutorialActive ? createTourDummyTransactions(language) : transactions,
    [isTutorialActive, language, transactions]
  );
  const displayAiInsight = useMemo(() => {
    if (isTutorialActive) {
      return getTourHighlightSummary(language);
    }
    return customAiInsight ?? buildLocalSummaryInsight(transactions, language);
  }, [isTutorialActive, language, customAiInsight, transactions]);
  const metrics = useMemo(() => computeKpiMetrics(activeTransactions), [activeTransactions]);
  const weeklySummary = useMemo(
    () => computeWeeklySummary(activeTransactions, getTodayIsoDate(), language),
    [activeTransactions, language]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(activeTransactions),
    [activeTransactions]
  );
  const fundingSourceBreakdown = useMemo(
    () => computeFundingSourceBreakdown(activeTransactions),
    [activeTransactions]
  );
  const dailySpending = useMemo(
    () => computeDailySpending(activeTransactions, language),
    [activeTransactions, language]
  );
  const sourceBreakdown = useMemo(
    () => computeSourceBreakdown(activeTransactions),
    [activeTransactions]
  );
  const observations = useMemo(
    () => buildDetailedFinancialObservations(activeTransactions, language),
    [activeTransactions, language]
  );
  const filteredTransactions = useMemo(
    () => filterTransactions(activeTransactions, filters),
    [activeTransactions, filters]
  );
  const recentTransactions = useMemo(() => activeTransactions.slice(0, 5), [activeTransactions]);
  const editingTransaction = useMemo(
    () => transactions.find((tx) => tx.id === editingTransactionId) ?? null,
    [transactions, editingTransactionId]
  );
  const latestExtracted = useMemo(() => {
    if (latestExtractedIds.length === 0) return [];
    const byId = new Map(transactions.map((tx) => [tx.id, tx]));
    return latestExtractedIds.map((id) => byId.get(id)).filter((tx) => Boolean(tx));
  }, [transactions, latestExtractedIds]);
  async function handleAnalysisSuccess(result) {
    if (isTutorialActive) return [];
    const userId = session?.user?.id;
    if (!userId) {
      throw new Error(t.common.sessionExpired);
    }
    const normalized = normalizeExtractedTransactions(
      result.transactions,
      result.source,
      getTodayIsoDate(),
      preferences.defaultFundingSource
    );
    if (normalized.length === 0) {
      return [];
    }
    setDbError(null);
    const insertPayloads = normalized.map(({ id: _id, createdAt: _createdAt, ...rest }) => rest);
    const inserted = await insertUserTransactions(userId, insertPayloads);
    if (activeUserIdRef.current !== userId) return inserted;
    setTransactions((prev) => sortTransactionsNewestFirst([...inserted, ...prev]));
    setLatestExtractedIds(inserted.map((tx) => tx.id));
    setWeeklyAiSummary(null);
    setWeeklyAiError(null);
    if (result.summary_insight && result.summary_insight.trim()) {
      const cleaned = result.summary_insight.trim();
      setCustomAiInsight(cleaned);
      setLatestSummary(cleaned);
    } else {
      setLatestSummary(null);
    }
    return inserted;
  }
  async function handleDeleteTransaction(id) {
    if (isTutorialActive) return;
    const userId = session?.user?.id;
    if (!userId) return;
    setDbError(null);
    try {
      await deleteUserTransaction(userId, id);
      if (activeUserIdRef.current !== userId) return;
      setTransactions((prev) => {
        const next = prev.filter((tx) => tx.id !== id);
        if (next.length === 0) {
          setCustomAiInsight(null);
        }
        return next;
      });
      setLatestExtractedIds((prev) => prev.filter((itemId) => itemId !== id));
      setWeeklyAiSummary(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : t.common.dbDeleteError;
      setDbError(message);
      throw new Error(message);
    }
  }
  async function handleVerifyTransaction(id) {
    if (isTutorialActive) return;
    const userId = session?.user?.id;
    if (!userId) return;
    const target = transactions.find((tx) => tx.id === id);
    if (!target) return;
    setDbError(null);
    try {
      const updated = await verifyUserTransaction(userId, target);
      if (activeUserIdRef.current !== userId) return;
      setTransactions((prev) => {
        const next = prev.map((tx) => tx.id === id ? updated : tx);
        if (next.every((tx) => tx.confidence !== "Perlu Cek")) {
          setFilters((f) => f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f);
        }
        return next;
      });
    } catch (err) {
      setDbError(err instanceof Error ? err.message : t.common.dbVerifyError);
    }
  }
  async function handleSaveTransaction(id, updates) {
    if (isTutorialActive) return;
    const userId = session?.user?.id;
    if (!userId) {
      throw new Error(t.common.sessionExpired);
    }
    const currentTx = transactions.find((tx) => tx.id === id);
    if (!currentTx) return;
    setDbError(null);
    try {
      const updated = await updateUserTransaction(userId, id, updates, currentTx.confidence);
      if (activeUserIdRef.current !== userId) return;
      setTransactions((prev) => {
        const next = sortTransactionsNewestFirst(
          prev.map((tx) => tx.id === id ? updated : tx)
        );
        if (next.every((tx) => tx.confidence !== "Perlu Cek")) {
          setFilters((f) => f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f);
        }
        return next;
      });
      setWeeklyAiSummary(null);
      setEditingTransactionId(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : t.common.dbUpdateError;
      setDbError(message);
      throw new Error(message);
    }
  }
  async function handleRefreshWeeklyAi() {
    if (weeklyAiLoading || isTutorialActive) return;
    setWeeklyAiLoading(true);
    setWeeklyAiError(null);
    try {
      const last7Days = filterLast7DaysTransactions(transactions);
      const summary = await refreshWeeklySummaryAi(
        last7Days.items,
        last7Days.startDateIso,
        last7Days.endDateIso,
        language
      );
      setWeeklyAiSummary(summary);
    } catch (err) {
      setWeeklyAiError(err instanceof Error ? err.message : t.dashboard.weeklyErrorFallback);
    } finally {
      setWeeklyAiLoading(false);
    }
  }
  async function handleAskAnalytics(question, history) {
    return askSpendlyAnalytics(question, activeTransactions, language, history);
  }
  function handleInspectNeedsReview() {
    if (isTutorialActive) return;
    const firstNeedsReview = transactions.find((tx) => tx.confidence === "Perlu Cek");
    if (firstNeedsReview) {
      setEditingTransactionId(firstNeedsReview.id);
    }
  }
  function handleChangePreferences(nextPrefs) {
    const saved = saveAppPreferences(nextPrefs);
    setPreferences(saved);
  }
  const handleFinishOrSkipTour = useCallback(() => {
    if (session?.user?.id) {
      markTutorialSeen(session.user.id);
    }
    setIsTutorialActive(false);
    setTourStepIndex(0);
    navigateTo("beranda");
  }, [session?.user?.id, navigateTo]);
  const handleReplayTour = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setTourStepIndex(0);
    setIsTutorialActive(true);
    navigateTo("beranda");
  }, [navigateTo]);
  async function handleConfirmClearAllData() {
    if (isTutorialActive) return;
    const userId = session?.user?.id;
    if (!userId || isClearingData) return;
    setIsClearingData(true);
    setDbError(null);
    try {
      await clearAllUserTransactions(userId);
      if (activeUserIdRef.current !== userId) return;
      setTransactions([]);
      setCustomAiInsight(null);
      setLatestExtractedIds([]);
      setLatestSummary(null);
      setWeeklyAiSummary(null);
      setWeeklyAiError(null);
      setFilters(DEFAULT_FILTERS);
      setIsClearModalOpen(false);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : t.common.dbClearError);
    } finally {
      setIsClearingData(false);
    }
  }
  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setDbError(null);
    try {
      await supabase.auth.signOut();
      activeUserIdRef.current = null;
      checkedTutorialUserIdRef.current = null;
      resetUserScopedState();
      setSession(null);
      setHasLoadedInitialUserData(true);
      setAuthSyncPending(false);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : t.common.logoutError);
    } finally {
      setIsLoggingOut(false);
    }
  }
  function handleExportCsv() {
    if (isTutorialActive || transactions.length === 0) return;
    const csvContent = generateTransactionsCsv(transactions);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spendly-transaksi-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  const handleUserUpdated = useCallback((updatedUser) => {
    setSession((prev) => prev ? { ...prev, user: updatedUser } : prev);
  }, []);
  if (!authReady || !bootMinElapsed) {
    return <LoadingScreen variant="boot" />;
  }
  if (!session) {
    if (authSyncPending) {
      return <LoadingScreen variant="auth" />;
    }
    return <>
        <AuthScreen
      theme={theme}
      onToggleTheme={() => setTheme((prev) => prev === "light" ? "dark" : "light")}
      onAuthSuccessStart={() => {
        setHasLoadedInitialUserData(false);
        setAuthSyncPending(true);
      }}
    />
        {!hasSelectedLanguage && <LanguageSelectorModal onConfirm={selectInitialLanguage} />}
      </>;
  }
  if (!hasLoadedInitialUserData) {
    return <LoadingScreen variant="auth" />;
  }
  const userEmail = session.user.email ?? "user@spendly.app";
  const rawMetadataUsername = typeof session.user.user_metadata?.username === "string" ? session.user.user_metadata.username : typeof session.user.user_metadata?.full_name === "string" ? session.user.user_metadata.full_name : void 0;
  const userDisplayName = resolveUserDisplayName(rawMetadataUsername, session.user.email);
  const isDemoAccount = isDemoJudgeEmail(session.user.email);
  return <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <SidebarNav
    activePage={activePage}
    onNavigate={navigateTo}
    collapsed={sidebarCollapsed}
    onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
    needsReviewCount={metrics.needsReviewCount}
    userDisplayName={userDisplayName}
    userEmail={userEmail}
    isDemoAccount={isDemoAccount}
    onLogout={() => void handleLogout()}
    isLoggingOut={isLoggingOut}
  />

      <div
    className={`min-h-screen transition-[padding] duration-200 pb-20 lg:pb-10 ${sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-[256px]"}`}
  >
        <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {dbError && <div
    role="alert"
    data-testid="db-error-alert"
    className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
  >
              <div className="flex items-start gap-2.5">
                <AlertCircle
    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
    aria-hidden="true"
  />
                <p className="leading-relaxed">{dbError}</p>
              </div>
              <button
    type="button"
    onClick={() => setDbError(null)}
    aria-label={t.common.closeDbErrorAria}
    className="text-rose-600 hover:text-rose-900 dark:text-rose-400 dark:hover:text-rose-200"
  >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>}

          {activePage === "beranda" && <DashboardPage
    userDisplayName={userDisplayName}
    metrics={metrics}
    weeklySummary={weeklySummary}
    weeklyAiSummary={isTutorialActive ? null : weeklyAiSummary}
    weeklyAiLoading={weeklyAiLoading}
    weeklyAiError={weeklyAiError}
    onRefreshWeeklyAi={() => void handleRefreshWeeklyAi()}
    categoryBreakdown={categoryBreakdown}
    sourceBreakdown={sourceBreakdown}
    recentTransactions={recentTransactions}
    aiInsight={displayAiInsight}
    isLoadingData={isLoadingData && !isTutorialActive}
    showWeeklySummary={preferences.showWeeklySummary}
    forceShowWeeklySummary={isTutorialActive}
    onNavigate={navigateTo}
    onEditTransaction={(tx) => {
      if (!isTutorialActive) setEditingTransactionId(tx.id);
    }}
    onInspectNeedsReview={handleInspectNeedsReview}
  />}

          {activePage === "catat" && <CapturePage
    key={session.user.id}
    defaultFundingSource={preferences.defaultFundingSource}
    onAnalysisSuccess={handleAnalysisSuccess}
    latestExtracted={latestExtracted}
    latestSummary={latestSummary}
    onSaveTransaction={handleSaveTransaction}
    onNavigate={navigateTo}
  />}

          {activePage === "riwayat" && <HistoryPage
    transactions={filteredTransactions}
    totalUnfilteredCount={activeTransactions.length}
    needsReviewCount={metrics.needsReviewCount}
    isLoadingData={isLoadingData && !isTutorialActive}
    confirmBeforeDelete={preferences.confirmBeforeDelete}
    filters={filters}
    onFiltersChange={setFilters}
    onDeleteTransaction={handleDeleteTransaction}
    onSaveTransaction={handleSaveTransaction}
    onVerifyTransaction={handleVerifyTransaction}
    onRequestClearAllData={() => {
      if (!isTutorialActive) setIsClearModalOpen(true);
    }}
    onExportCsv={handleExportCsv}
    onNavigate={navigateTo}
  />}

          {activePage === "analitik" && <AnalyticsPage
    key={session.user.id}
    metrics={metrics}
    weeklySummary={weeklySummary}
    categoryBreakdown={categoryBreakdown}
    fundingSourceBreakdown={fundingSourceBreakdown}
    dailySpending={dailySpending}
    sourceBreakdown={sourceBreakdown}
    aiInsight={displayAiInsight}
    observations={observations}
    onAskAnalytics={handleAskAnalytics}
    onNavigate={navigateTo}
  />}

          {activePage === "akun" && <AccountPage
    key={session.user.id}
    user={session.user}
    displayName={userDisplayName}
    isDemoAccount={isDemoAccount}
    theme={theme}
    onChangeTheme={setTheme}
    preferences={preferences}
    onChangePreferences={handleChangePreferences}
    onOpenTutorial={handleReplayTour}
    onUserUpdated={handleUserUpdated}
  />}
        </main>
      </div>

      <EditTransactionModal
    transaction={editingTransaction}
    onClose={() => setEditingTransactionId(null)}
    onSave={handleSaveTransaction}
    onDelete={handleDeleteTransaction}
  />

      <ConfirmClearModal
    isOpen={isClearModalOpen}
    transactionCount={transactions.length}
    isClearing={isClearingData}
    onCancel={() => setIsClearModalOpen(false)}
    onConfirm={() => void handleConfirmClearAllData()}
  />

      <InteractiveTourOverlay
    isActive={isTutorialActive}
    stepIndex={tourStepIndex}
    activePage={activePage}
    onStepChange={setTourStepIndex}
    onNavigate={navigateTo}
    onSkip={handleFinishOrSkipTour}
    onFinish={handleFinishOrSkipTour}
  />

      {!hasSelectedLanguage && <LanguageSelectorModal onConfirm={selectInitialLanguage} />}
    </div>;
}
function App() {
  return <LanguageProvider>
      <AppContent />
    </LanguageProvider>;
}
export {
  App as default
};
