import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { AlertCircle, Loader2, Wallet, X } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { SidebarNav } from './components/SidebarNav';
import { DashboardPage } from './components/DashboardPage';
import { CapturePage } from './components/CapturePage';
import { HistoryPage } from './components/HistoryPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { AccountPage } from './components/AccountPage';
import {
  EditTransactionModal,
  type TransactionEditPayload,
} from './components/EditTransactionModal';
import { ConfirmClearModal } from './components/ConfirmClearModal';
import { isDemoJudgeEmail, supabase } from './lib/supabaseClient';
import { askSpendlyAnalytics, refreshWeeklySummaryAi } from './services/spendlyApi';
import {
  clearAllUserTransactions,
  deleteUserTransaction,
  fetchUserTransactions,
  insertUserTransactions,
  seedSampleTransactionsForUser,
  updateUserTransaction,
  verifyUserTransaction,
} from './services/transactionsService';
import type {
  AnalyzeApiResponse,
  ExpenseTransaction,
  PageRoute,
  ThemeMode,
  TransactionFilters,
} from './types';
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
  resolveUserDisplayName,
} from './utils/expenseLogic';
import { INITIAL_AI_INSIGHT } from './utils/sampleData';
import { sortTransactionsNewestFirst } from './utils/supabaseMapper';

const STORAGE_KEY_THEME = 'spendly_theme_v1';

const ROUTE_TO_PATH: Record<PageRoute, string> = {
  beranda: '/',
  catat: '/catat',
  riwayat: '/riwayat',
  analitik: '/analitik',
  akun: '/akun',
};

const DEFAULT_FILTERS: TransactionFilters = {
  search: '',
  type: 'Semua',
  category: 'Semua',
  source: 'Semua',
  fundingSource: 'Semua',
  onlyNeedsReview: false,
};

function resolveRouteFromPathname(pathname: string): PageRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/catat') return 'catat';
  if (clean === '/riwayat') return 'riwayat';
  if (clean === '/analitik') return 'analitik';
  if (clean === '/akun') return 'akun';
  return 'beranda';
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Default to crisp light mode
  }
  return 'light';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageRoute>(() =>
    resolveRouteFromPathname(window.location.pathname)
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());

  // Supabase Auth session state
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Per-account transaction state (strictly loaded from Supabase PostgreSQL)
  const [transactions, setTransactions] = useState<ExpenseTransaction[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSeedingSample, setIsSeedingSample] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [aiInsight, setAiInsight] = useState<string>(() => buildLocalSummaryInsight([]));
  const [latestExtractedIds, setLatestExtractedIds] = useState<string[]>([]);
  const [latestSummary, setLatestSummary] = useState<string | null>(null);

  // Weekly AI Summary Refresh state
  const [weeklyAiSummary, setWeeklyAiSummary] = useState<string | null>(null);
  const [weeklyAiLoading, setWeeklyAiLoading] = useState(false);
  const [weeklyAiError, setWeeklyAiError] = useState<string | null>(null);

  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_FILTERS);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  // Guards against stale async responses across account switches & double auto-seeding
  const activeUserIdRef = useRef<string | null>(null);
  const autoSeededUserIdRef = useRef<string | null>(null);

  const resetUserScopedState = useCallback(() => {
    setTransactions([]);
    setAiInsight(buildLocalSummaryInsight([]));
    setLatestExtractedIds([]);
    setLatestSummary(null);
    setWeeklyAiSummary(null);
    setWeeklyAiError(null);
    setWeeklyAiLoading(false);
    setFilters(DEFAULT_FILTERS);
    setEditingTransactionId(null);
    setIsClearModalOpen(false);
    setDbError(null);
  }, []);

  const loadTransactionsForUser = useCallback(
    async (userId: string, email: string | undefined) => {
      setIsLoadingData(true);
      setDbError(null);
      try {
        let rows = await fetchUserTransactions(userId);
        if (activeUserIdRef.current !== userId) return;

        // Auto-seed Demo Judge account once per login when empty so judges see a rich dashboard
        if (
          rows.length === 0 &&
          isDemoJudgeEmail(email) &&
          autoSeededUserIdRef.current !== userId
        ) {
          autoSeededUserIdRef.current = userId;
          setIsSeedingSample(true);
          try {
            rows = await seedSampleTransactionsForUser(userId);
            if (activeUserIdRef.current !== userId) return;
            setTransactions(rows);
            setAiInsight(INITIAL_AI_INSIGHT);
            return;
          } finally {
            setIsSeedingSample(false);
          }
        }

        setTransactions(rows);
        setAiInsight(rows.length > 0 ? buildLocalSummaryInsight(rows) : buildLocalSummaryInsight([]));
      } catch (err) {
        if (activeUserIdRef.current !== userId) return;
        setDbError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat transaksi dari database. Silakan muat ulang halaman.'
        );
      } finally {
        if (activeUserIdRef.current === userId) {
          setIsLoadingData(false);
        }
      }
    },
    []
  );

  // Sync light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  // Sync browser back/forward navigation
  useEffect(() => {
    function handlePopState() {
      setActivePage(resolveRouteFromPathname(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Initialize Supabase Auth session and subscribe to auth state changes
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
          void loadTransactionsForUser(initialUserId, initialSession?.user?.email);
        }
      } catch {
        if (!isMounted) return;
        activeUserIdRef.current = null;
        setSession(null);
        setAuthReady(true);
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
        resetUserScopedState();
        if (!nextUserId) {
          autoSeededUserIdRef.current = null;
          setIsLoadingData(false);
        } else {
          void loadTransactionsForUser(nextUserId, nextSession?.user?.email);
        }
      }
    });

    return () => {
      isMounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadTransactionsForUser, resetUserScopedState]);

  function navigateTo(page: PageRoute) {
    setActivePage(page);
    const targetPath = ROUTE_TO_PATH[page];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ page }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const metrics = useMemo(() => computeKpiMetrics(transactions), [transactions]);
  const weeklySummary = useMemo(() => computeWeeklySummary(transactions), [transactions]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions),
    [transactions]
  );
  const fundingSourceBreakdown = useMemo(
    () => computeFundingSourceBreakdown(transactions),
    [transactions]
  );
  const dailySpending = useMemo(() => computeDailySpending(transactions), [transactions]);
  const sourceBreakdown = useMemo(() => computeSourceBreakdown(transactions), [transactions]);
  const observations = useMemo(
    () => buildDetailedFinancialObservations(transactions),
    [transactions]
  );
  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, filters),
    [transactions, filters]
  );
  const recentTransactions = useMemo(() => transactions.slice(0, 5), [transactions]);

  const editingTransaction = useMemo(
    () => transactions.find((tx) => tx.id === editingTransactionId) ?? null,
    [transactions, editingTransactionId]
  );

  const latestExtracted = useMemo(() => {
    if (latestExtractedIds.length === 0) return [];
    const byId = new Map(transactions.map((tx) => [tx.id, tx]));
    return latestExtractedIds
      .map((id) => byId.get(id))
      .filter((tx): tx is ExpenseTransaction => Boolean(tx));
  }, [transactions, latestExtractedIds]);

  async function handleAnalysisSuccess(result: AnalyzeApiResponse): Promise<ExpenseTransaction[]> {
    const userId = session?.user?.id;
    if (!userId) {
      throw new Error('Sesi akun tidak ditemukan. Silakan masuk kembali.');
    }

    const normalized = normalizeExtractedTransactions(
      result.transactions,
      result.source,
      getTodayIsoDate()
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
      setAiInsight(cleaned);
      setLatestSummary(cleaned);
    } else {
      setLatestSummary(null);
    }

    return inserted;
  }

  async function handleDeleteTransaction(id: string): Promise<void> {
    const userId = session?.user?.id;
    if (!userId) return;

    setDbError(null);
    try {
      await deleteUserTransaction(userId, id);
      if (activeUserIdRef.current !== userId) return;

      setTransactions((prev) => {
        const next = prev.filter((tx) => tx.id !== id);
        if (next.length === 0) {
          setAiInsight(buildLocalSummaryInsight([]));
        }
        return next;
      });
      setLatestExtractedIds((prev) => prev.filter((itemId) => itemId !== id));
      setWeeklyAiSummary(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus transaksi dari database.';
      setDbError(message);
      throw new Error(message);
    }
  }

  async function handleVerifyTransaction(id: string): Promise<void> {
    const userId = session?.user?.id;
    if (!userId) return;
    const target = transactions.find((tx) => tx.id === id);
    if (!target) return;

    setDbError(null);
    try {
      const updated = await verifyUserTransaction(userId, target);
      if (activeUserIdRef.current !== userId) return;

      setTransactions((prev) => {
        const next = prev.map((tx) => (tx.id === id ? updated : tx));
        if (next.every((tx) => tx.confidence !== 'Perlu Cek')) {
          setFilters((f) => (f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f));
        }
        return next;
      });
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal memverifikasi transaksi di database.'
      );
    }
  }

  async function handleSaveTransaction(
    id: string,
    updates: TransactionEditPayload
  ): Promise<void> {
    const userId = session?.user?.id;
    if (!userId) {
      throw new Error('Sesi akun tidak ditemukan. Silakan masuk kembali.');
    }
    const currentTx = transactions.find((tx) => tx.id === id);
    if (!currentTx) return;

    setDbError(null);
    try {
      const updated = await updateUserTransaction(userId, id, updates, currentTx.confidence);
      if (activeUserIdRef.current !== userId) return;

      setTransactions((prev) => {
        const next = sortTransactionsNewestFirst(
          prev.map((tx) => (tx.id === id ? updated : tx))
        );
        if (next.every((tx) => tx.confidence !== 'Perlu Cek')) {
          setFilters((f) => (f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f));
        }
        return next;
      });
      setWeeklyAiSummary(null);
      setEditingTransactionId(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memperbarui transaksi di database.';
      setDbError(message);
      throw new Error(message);
    }
  }

  async function handleRefreshWeeklyAi() {
    if (weeklyAiLoading) return;
    setWeeklyAiLoading(true);
    setWeeklyAiError(null);
    try {
      const last7Days = filterLast7DaysTransactions(transactions);
      const summary = await refreshWeeklySummaryAi(
        last7Days.items,
        last7Days.startDateIso,
        last7Days.endDateIso
      );
      setWeeklyAiSummary(summary);
    } catch (err) {
      setWeeklyAiError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui ringkasan AI mingguan. Silakan coba lagi.'
      );
    } finally {
      setWeeklyAiLoading(false);
    }
  }

  async function handleAskAnalytics(question: string): Promise<string> {
    return askSpendlyAnalytics(question, transactions);
  }

  function handleInspectNeedsReview() {
    const firstNeedsReview = transactions.find((tx) => tx.confidence === 'Perlu Cek');
    if (firstNeedsReview) {
      setEditingTransactionId(firstNeedsReview.id);
    }
  }

  async function handleLoadSampleData() {
    const userId = session?.user?.id;
    if (!userId || isSeedingSample) return;

    setIsSeedingSample(true);
    setDbError(null);
    try {
      const inserted = await seedSampleTransactionsForUser(userId);
      if (activeUserIdRef.current !== userId) return;

      setTransactions((prev) => sortTransactionsNewestFirst([...inserted, ...prev]));
      setAiInsight(INITIAL_AI_INSIGHT);
      setLatestExtractedIds([]);
      setLatestSummary(null);
      setWeeklyAiSummary(null);
      setWeeklyAiError(null);
      setFilters(DEFAULT_FILTERS);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal memuat data contoh ke database.'
      );
    } finally {
      setIsSeedingSample(false);
    }
  }

  async function handleConfirmClearAllData() {
    const userId = session?.user?.id;
    if (!userId || isClearingData) return;

    setIsClearingData(true);
    setDbError(null);
    try {
      await clearAllUserTransactions(userId);
      if (activeUserIdRef.current !== userId) return;

      setTransactions([]);
      setAiInsight(buildLocalSummaryInsight([]));
      setLatestExtractedIds([]);
      setLatestSummary(null);
      setWeeklyAiSummary(null);
      setWeeklyAiError(null);
      setFilters(DEFAULT_FILTERS);
      setIsClearModalOpen(false);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal mengosongkan transaksi dari database.'
      );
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
      autoSeededUserIdRef.current = null;
      resetUserScopedState();
      setSession(null);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal keluar dari akun. Silakan coba lagi.'
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleExportCsv() {
    if (transactions.length === 0) return;
    const csvContent = generateTransactionsCsv(transactions);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spendly-transaksi-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const handleUserUpdated = useCallback((updatedUser: User) => {
    setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
  }, []);

  // Initial session check splash
  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs dark:bg-blue-600">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight">Spendly</span>
        </div>
        <div className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-sky-400" aria-hidden="true" />
          <span>Memeriksa sesi akun...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated state -> Indonesian Auth Screen
  if (!session) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />
    );
  }

  const userEmail = session.user.email ?? 'pengguna@spendly.app';
  const rawMetadataUsername =
    typeof session.user.user_metadata?.username === 'string'
      ? session.user.user_metadata.username
      : typeof session.user.user_metadata?.full_name === 'string'
        ? session.user.user_metadata.full_name
        : undefined;
  const userDisplayName = resolveUserDisplayName(rawMetadataUsername, session.user.email);
  const isDemoAccount = isDemoJudgeEmail(session.user.email);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <SidebarNav
        activePage={activePage}
        onNavigate={navigateTo}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        needsReviewCount={metrics.needsReviewCount}
        userDisplayName={userDisplayName}
        userEmail={userEmail}
        isDemoAccount={isDemoAccount}
        onLogout={() => void handleLogout()}
        isLoggingOut={isLoggingOut}
      />

      <div
        className={`min-h-screen transition-[padding] duration-200 pb-20 lg:pb-10 ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[256px]'
        }`}
      >
        <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {dbError && (
            <div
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
                aria-label="Tutup pesan kesalahan database"
                className="text-rose-600 hover:text-rose-900 dark:text-rose-400 dark:hover:text-rose-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {activePage === 'beranda' && (
            <DashboardPage
              userDisplayName={userDisplayName}
              metrics={metrics}
              weeklySummary={weeklySummary}
              weeklyAiSummary={weeklyAiSummary}
              weeklyAiLoading={weeklyAiLoading}
              weeklyAiError={weeklyAiError}
              onRefreshWeeklyAi={() => void handleRefreshWeeklyAi()}
              categoryBreakdown={categoryBreakdown}
              sourceBreakdown={sourceBreakdown}
              recentTransactions={recentTransactions}
              aiInsight={aiInsight}
              isLoadingData={isLoadingData}
              isSeedingSample={isSeedingSample}
              onLoadSampleData={() => void handleLoadSampleData()}
              onNavigate={navigateTo}
              onEditTransaction={(tx) => setEditingTransactionId(tx.id)}
              onInspectNeedsReview={handleInspectNeedsReview}
            />
          )}

          {activePage === 'catat' && (
            <CapturePage
              key={session.user.id}
              onAnalysisSuccess={handleAnalysisSuccess}
              latestExtracted={latestExtracted}
              latestSummary={latestSummary}
              onSaveTransaction={handleSaveTransaction}
              onNavigate={navigateTo}
            />
          )}

          {activePage === 'riwayat' && (
            <HistoryPage
              transactions={filteredTransactions}
              totalUnfilteredCount={transactions.length}
              needsReviewCount={metrics.needsReviewCount}
              isLoadingData={isLoadingData}
              isSeedingSample={isSeedingSample}
              filters={filters}
              onFiltersChange={setFilters}
              onDeleteTransaction={handleDeleteTransaction}
              onSaveTransaction={handleSaveTransaction}
              onVerifyTransaction={handleVerifyTransaction}
              onLoadSampleData={() => void handleLoadSampleData()}
              onRequestClearAllData={() => setIsClearModalOpen(true)}
              onExportCsv={handleExportCsv}
              onNavigate={navigateTo}
            />
          )}

          {activePage === 'analitik' && (
            <AnalyticsPage
              key={session.user.id}
              metrics={metrics}
              weeklySummary={weeklySummary}
              categoryBreakdown={categoryBreakdown}
              fundingSourceBreakdown={fundingSourceBreakdown}
              dailySpending={dailySpending}
              sourceBreakdown={sourceBreakdown}
              aiInsight={aiInsight}
              observations={observations}
              onAskAnalytics={handleAskAnalytics}
              onNavigate={navigateTo}
            />
          )}

          {activePage === 'akun' && (
            <AccountPage
              key={session.user.id}
              user={session.user}
              displayName={userDisplayName}
              isDemoAccount={isDemoAccount}
              onUserUpdated={handleUserUpdated}
              onLogout={() => void handleLogout()}
              isLoggingOut={isLoggingOut}
            />
          )}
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
    </div>
  );
}
