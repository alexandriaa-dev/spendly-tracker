import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Database,
  Loader2,
  Mic,
  Plus,
  Receipt,
  RefreshCw,
  Sparkles,
  Type as TypeIcon,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type {
  CategoryBreakdownItem,
  ExpenseTransaction,
  InputSource,
  KpiMetrics,
  PageRoute,
  SourceBreakdownItem,
  WeeklySummaryMetrics,
} from '../types';
import {
  formatCompactIdr,
  formatDateId,
  formatIdr,
  formatSignedIdr,
  getDynamicIndonesianGreeting,
  getRealtimeGreetingState,
} from '../utils/expenseLogic';
import { FundingSourceBadge, TransactionTypeBadge } from './FundingSourceBadge';

interface DashboardPageProps {
  userDisplayName: string;
  metrics: KpiMetrics;
  weeklySummary: WeeklySummaryMetrics;
  weeklyAiSummary: string | null;
  weeklyAiLoading: boolean;
  weeklyAiError: string | null;
  onRefreshWeeklyAi: () => void;
  categoryBreakdown: CategoryBreakdownItem[];
  sourceBreakdown: SourceBreakdownItem[];
  recentTransactions: ExpenseTransaction[];
  aiInsight: string;
  isLoadingData: boolean;
  isSeedingSample: boolean;
  onLoadSampleData: () => void;
  onNavigate: (page: PageRoute) => void;
  onEditTransaction: (tx: ExpenseTransaction) => void;
  onInspectNeedsReview: () => void;
}

function SourceTag({ source }: { source: InputSource }) {
  const Icon = source === 'Suara' ? Mic : source === 'Struk' ? Receipt : TypeIcon;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
      <Icon className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      <span>{source}</span>
    </span>
  );
}

function ConfidenceText({ confidence }: { confidence: ExpenseTransaction['confidence'] }) {
  if (confidence === 'Perlu Cek') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Perlu Cek</span>
      </span>
    );
  }
  if (confidence === 'Sedang') {
    return (
      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
        Sedang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Tinggi</span>
    </span>
  );
}

export function DashboardPage({
  userDisplayName,
  metrics,
  weeklySummary,
  weeklyAiSummary,
  weeklyAiLoading,
  weeklyAiError,
  onRefreshWeeklyAi,
  categoryBreakdown,
  sourceBreakdown,
  recentTransactions,
  aiInsight,
  isLoadingData,
  isSeedingSample,
  onLoadSampleData,
  onNavigate,
  onEditTransaction,
  onInspectNeedsReview,
}: DashboardPageProps) {
  const [greetingClock, setGreetingClock] = useState(() => ({
    clock: getRealtimeGreetingState(new Date()),
    seed: Math.random(),
  }));

  useEffect(() => {
    const syncClock = () => {
      const next = getRealtimeGreetingState(new Date());
      setGreetingClock((prev) => {
        if (
          prev.clock.dateIso === next.dateIso &&
          prev.clock.hour === next.hour &&
          prev.clock.minute === next.minute &&
          prev.clock.timeLabel === next.timeLabel
        ) {
          return prev;
        }
        return {
          clock: next,
          seed: prev.clock.period !== next.period ? Math.random() : prev.seed,
        };
      });
    };

    syncClock();
    const intervalId = window.setInterval(syncClock, 1000);
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncClock();
      }
    };

    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const clockState = greetingClock.clock;
  const dynamicGreeting = useMemo(
    () => getDynamicIndonesianGreeting(userDisplayName, clockState.hour, greetingClock.seed),
    [userDisplayName, clockState.hour, greetingClock.seed]
  );
  const topSource = [...sourceBreakdown].sort((a, b) => b.count - a.count)[0];
  const isNetSurplus = metrics.netCashflowIdr >= 0;
  const isWeeklySurplus = weeklySummary.netCashflowIdr >= 0;

  if (isLoadingData) {
    return (
      <div className="animate-page-enter space-y-6" aria-busy="true" aria-live="polite">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="h-3.5 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-8 w-72 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-slate-200/80 dark:bg-slate-800/80" />
          </div>
          <div className="h-11 w-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-7 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2.5 h-3 w-28 animate-pulse rounded bg-slate-200/70 dark:bg-slate-800/70" />
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-page-enter space-y-6">
      {/* Executive Greeting Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p
            data-testid="dashboard-realtime-clock"
            className="text-xs font-semibold tabular-nums text-blue-600 dark:text-sky-400"
          >
            Ringkasan Harian · {clockState.dateLabel} · {clockState.timeLabel}
          </p>
          <h1
            data-testid="dashboard-greeting-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[30px] [text-wrap:balance] dark:text-white"
          >
            {dynamicGreeting}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Catat pemasukan dan pengeluaran dari suara, struk kertas, maupun bukti bayar digital.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('catat')}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Catat Transaksi</span>
        </button>
      </div>

      {/* Clean Onboarding Banner for Empty Accounts */}
      {metrics.transactionCount === 0 && (
        <section
          data-testid="empty-account-onboarding"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-slate-50 p-5 shadow-xs sm:flex-row sm:items-center sm:p-6 dark:border-blue-900/60 dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900"
        >
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
              Akun Anda Siap Digunakan
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Belum ada transaksi di akun ini
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Mulai catat pengeluaran atau pemasukan pertama Anda lewat suara, foto struk, atau teks
              cepat — atau muat 9 transaksi contoh Indonesia untuk mencoba seluruh fitur analitik.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('catat')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Catat Pengeluaran Pertama</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              disabled={isSeedingSample}
              data-testid="dashboard-load-sample-btn"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {isSeedingSample ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Memuat Contoh...</span>
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muat Data Contoh</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Verification Notice when any item needs review */}
      {metrics.needsReviewCount > 0 && (
        <div
          role="alert"
          data-testid="needs-review-banner"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/80 px-5 py-4 backdrop-blur-sm sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/35"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                {metrics.needsReviewCount} transaksi bertanda Perlu Cek
              </p>
              <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200/80">
                Ada nominal dari struk buram atau audio kurang jelas yang sebaiknya dikonfirmasi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onInspectNeedsReview}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-950 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <span>Periksa Sekarang</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4-Card KPI Bento Grid */}
      <section aria-label="Ringkasan metrik utama" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Total Pemasukan */}
        <article className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm transition-transform duration-150 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Pemasukan
          </p>
          <p
            data-testid="kpi-total-income"
            className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400"
          >
            +{formatIdr(metrics.totalIncomeIdr)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
              {metrics.incomeCount}
            </span>{' '}
            transaksi pemasukan tercatat
          </p>
        </article>

        {/* KPI 2: Total Pengeluaran */}
        <article className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm transition-transform duration-150 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Pengeluaran
          </p>
          <p
            data-testid="kpi-total-amount"
            className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-rose-600 tabular-nums dark:text-rose-400"
          >
            -{formatIdr(metrics.totalExpenseIdr)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Hari ini{' '}
            <span className="font-mono font-semibold text-blue-600 tabular-nums dark:text-sky-400">
              {formatIdr(metrics.todayAmountIdr)}
            </span>
          </p>
        </article>

        {/* KPI 3: Saldo / Arus Kas Bersih */}
        <article className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm transition-transform duration-150 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Saldo / Arus Kas Bersih
          </p>
          <p
            data-testid="kpi-net-cashflow"
            className={`mt-2.5 font-mono text-2xl font-bold tracking-tight tabular-nums ${
              isNetSurplus
                ? 'text-blue-700 dark:text-sky-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {metrics.netCashflowIdr > 0
              ? `+${formatIdr(metrics.netCashflowIdr)}`
              : formatIdr(metrics.netCashflowIdr)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isNetSurplus ? (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Arus kas surplus positif
              </span>
            ) : (
              <span className="font-medium text-amber-700 dark:text-amber-400">
                Pengeluaran melampaui pemasukan
              </span>
            )}
          </p>
        </article>

        {/* KPI 4: Jumlah Transaksi */}
        <article className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm transition-transform duration-150 hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Transaksi
          </p>
          <p
            data-testid="kpi-transaction-count"
            className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white"
          >
            {metrics.transactionCount}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {metrics.incomeCount} masuk · {metrics.expenseCount} keluar
            {metrics.topCategory.name ? ` · Top ${metrics.topCategory.sharePercent}%` : ''}
          </p>
        </article>
      </section>

      {/* Prominent Weekly Cashflow Summary Card (Ringkasan 7 Hari Terakhir) */}
      <section
        aria-labelledby="weekly-summary-title"
        data-testid="weekly-summary-card"
        className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-white via-blue-50/40 to-slate-50 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-sky-400/15 dark:text-sky-400">
              <CalendarRange className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="weekly-summary-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Ringkasan 7 Hari Terakhir
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Periode{' '}
                <span className="font-mono tabular-nums">
                  {formatDateId(weeklySummary.startDateIso)} – {formatDateId(weeklySummary.endDateIso)}
                </span>{' '}
                · {weeklySummary.transactionCount} transaksi
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="refresh-weekly-ai-btn"
            onClick={onRefreshWeeklyAi}
            disabled={weeklyAiLoading || weeklySummary.transactionCount === 0}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 shadow-2xs transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            {weeklyAiLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Memperbarui AI...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Perbarui Ringkasan AI</span>
              </>
            )}
          </button>
        </div>

        {/* 3 Crisp Weekly Metric Items */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pemasukan (7 Hari)
            </p>
            <p
              data-testid="weekly-income-amount"
              className="mt-1.5 font-mono text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400"
            >
              +{formatIdr(weeklySummary.incomeIdr)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pengeluaran (7 Hari)
            </p>
            <p
              data-testid="weekly-expense-amount"
              className="mt-1.5 font-mono text-lg font-bold text-rose-600 tabular-nums dark:text-rose-400"
            >
              -{formatIdr(weeklySummary.expenseIdr)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Arus Kas Bersih (7 Hari)
            </p>
            <p
              data-testid="weekly-net-amount"
              className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
                isWeeklySurplus
                  ? 'text-blue-700 dark:text-sky-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {weeklySummary.netCashflowIdr > 0
                ? `+${formatIdr(weeklySummary.netCashflowIdr)}`
                : formatIdr(weeklySummary.netCashflowIdr)}
            </p>
          </div>
        </div>

        {/* Weekly Summary Text + AI Fresh Commentary */}
        <div className="mt-4 rounded-xl border border-slate-200/70 bg-white/80 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{weeklyAiSummary ? 'Komentar AI Mingguan Terbaru' : 'Ringkasan Arus Kas Mingguan'}</span>
          </div>
          <p
            data-testid="weekly-summary-text"
            className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200"
          >
            {weeklyAiSummary ?? weeklySummary.summaryText}
          </p>
          {weeklyAiError && (
            <p
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{weeklyAiError}</span>
            </p>
          )}
        </div>
      </section>

      {/* 2-Column Visual Section: Category Donut Chart + Executive AI Insight Card */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Category Donut Chart */}
        <section
          aria-labelledby="beranda-chart-title"
          className="flex flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="beranda-chart-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Distribusi Pengeluaran per Kategori
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Proporsi belanja otomatis berdasarkan kategori pengeluaran
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analitik')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-sky-400 dark:hover:text-sky-300 whitespace-nowrap"
            >
              <span>Detail</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Grafik kategori belum tersedia
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Mulai catat pengeluaran lewat menu Catat AI untuk melihat komposisi kategori.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid flex-1 grid-cols-1 items-center gap-6 sm:grid-cols-12">
              <div className="relative h-[220px] min-h-[220px] sm:col-span-5">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amountIdr"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={88}
                      paddingAngle={2}
                      strokeWidth={0}
                      isAnimationActive={false}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [formatIdr(Number(value ?? 0)), 'Total']}
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: 'none',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                        padding: '8px 12px',
                      }}
                      itemStyle={{ color: '#F8FAFC', fontFamily: 'JetBrains Mono, monospace' }}
                      labelStyle={{ color: '#CBD5E1', marginBottom: '2px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Pengeluaran
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                    {formatCompactIdr(metrics.totalExpenseIdr)}
                  </span>
                </div>
              </div>

              <div className="space-y-3 sm:col-span-7">
                {categoryBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {item.category}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span className="text-slate-400 dark:text-slate-500">
                        {item.sharePercent}%
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatIdr(item.amountIdr)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Executive AI Insight Card */}
        <section
          aria-labelledby="beranda-insight-title"
          data-testid="ai-insight-banner"
          className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 text-white shadow-sm lg:col-span-5"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <h2 id="beranda-insight-title">Insight AI Spendly</h2>
            </div>

            <p className="mt-4 text-[15px] leading-relaxed font-medium text-slate-100">
              {aiInsight}
            </p>
          </div>

          <div className="mt-6 space-y-4 border-t border-white/10 pt-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] text-slate-400">Mode Terfavorit</p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {topSource && topSource.count > 0
                    ? `${topSource.source} (${topSource.sharePercent}%)`
                    : 'Belum ada'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Sumber Dana Utama</p>
                <p className="mt-1 truncate text-sm font-semibold text-sky-300">
                  {weeklySummary.topFundingSource.name ?? 'Belum ada'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('analitik')}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <span>Tanya Spendly & Analitik</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Recent 5 Transactions Preview */}
      <section
        aria-labelledby="beranda-recent-title"
        className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 px-5 py-4 sm:px-6 dark:border-slate-800">
          <div>
            <h2
              id="beranda-recent-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Transaksi Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              5 pencatatan terakhir lengkap dengan label sumber dana dan tipe transaksi
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 dark:text-sky-400 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Belum ada transaksi tersimpan
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Mulai catat pemasukan atau pengeluaran lewat suara, struk/bukti bayar, atau teks singkat.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('catat')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Catat Pengeluaran Pertama</span>
              </button>
              <button
                type="button"
                onClick={onLoadSampleData}
                disabled={isSeedingSample}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                {isSeedingSample ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Memuat...</span>
                  </>
                ) : (
                  <>
                    <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Muat Data Contoh</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentTransactions.map((tx) => (
              <div
                key={tx.id}
                data-testid="recent-transaction-item"
                className="flex flex-col justify-between gap-2.5 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:px-6 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="truncate text-left text-sm font-semibold text-slate-900 transition-colors hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-sky-400"
                    >
                      {tx.item}
                    </button>
                    {tx.type === 'Pemasukan' && <TransactionTypeBadge type={tx.type} />}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{tx.category}</span>
                    <span aria-hidden="true">·</span>
                    <FundingSourceBadge source={tx.funding_source} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateId(tx.date)}</span>
                    <span aria-hidden="true">·</span>
                    <SourceTag source={tx.source} />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <ConfidenceText confidence={tx.confidence} />
                  <span
                    className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                      tx.type === 'Pemasukan'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatSignedIdr(tx.amount_idr, tx.type)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
