import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { KpiBentoGrid } from './components/KpiBentoGrid';
import { InsightAndReviewBanners } from './components/InsightAndReviewBanners';
import { MultimodalInputPanel } from './components/MultimodalInputPanel';
import { CategoryChart } from './components/CategoryChart';
import { TransactionTable } from './components/TransactionTable';
import { EditTransactionModal } from './components/EditTransactionModal';
import type {
  AnalyzeApiResponse,
  ExpenseCategory,
  ExpenseTransaction,
  TransactionFilters,
} from './types';
import {
  buildLocalSummaryInsight,
  computeCategoryBreakdown,
  computeKpiMetrics,
  filterTransactions,
  generateTransactionsCsv,
  getTodayIsoDate,
  normalizeExtractedTransactions,
} from './utils/expenseLogic';
import { createSampleTransactions, INITIAL_AI_INSIGHT } from './utils/sampleData';

const STORAGE_KEY_TRANSACTIONS = 'spendly_transactions_v1';
const STORAGE_KEY_INSIGHT = 'spendly_insight_v1';

function loadInitialTransactions(): ExpenseTransaction[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
    if (raw === null) {
      return createSampleTransactions();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as ExpenseTransaction[];
    }
  } catch {
    // Fallback to demo data if localStorage is unavailable or corrupted
  }
  return createSampleTransactions();
}

function loadInitialInsight(initialTransactions: ExpenseTransaction[]): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_INSIGHT);
    if (saved && saved.trim()) return saved;
  } catch {
    // Ignore storage read errors
  }
  if (initialTransactions.length === 0) {
    return buildLocalSummaryInsight([]);
  }
  return INITIAL_AI_INSIGHT;
}

export default function App() {
  const [transactions, setTransactions] = useState<ExpenseTransaction[]>(() =>
    loadInitialTransactions()
  );
  const [aiInsight, setAiInsight] = useState<string>(() =>
    loadInitialInsight(loadInitialTransactions())
  );
  const [filters, setFilters] = useState<TransactionFilters>({
    search: '',
    category: 'Semua',
    source: 'Semua',
    onlyNeedsReview: false,
  });
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);

  const editingTransaction = useMemo(
    () => transactions.find((tx) => tx.id === editingTransactionId) ?? null,
    [transactions, editingTransactionId]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [transactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_INSIGHT, aiInsight);
    } catch {
      // Ignore quota errors gracefully
    }
  }, [aiInsight]);

  const metrics = useMemo(() => computeKpiMetrics(transactions), [transactions]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions),
    [transactions]
  );
  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, filters),
    [transactions, filters]
  );

  function handleAnalysisSuccess(result: AnalyzeApiResponse) {
    const normalized = normalizeExtractedTransactions(
      result.transactions,
      result.source,
      getTodayIsoDate()
    );
    if (normalized.length > 0) {
      setTransactions((prev) => [...normalized, ...prev]);
    }
    if (result.summary_insight && result.summary_insight.trim()) {
      setAiInsight(result.summary_insight.trim());
    }
  }

  function handleDeleteTransaction(id: string) {
    setTransactions((prev) => {
      const next = prev.filter((tx) => tx.id !== id);
      if (next.length === 0) {
        setAiInsight(buildLocalSummaryInsight([]));
      }
      return next;
    });
  }

  function handleVerifyTransaction(id: string) {
    setTransactions((prev) => {
      const next = prev.map((tx) =>
        tx.id === id
          ? {
              ...tx,
              confidence: 'Tinggi' as const,
              notes: tx.notes ? `${tx.notes} (Terverifikasi)` : 'Terverifikasi pengguna',
            }
          : tx
      );
      if (next.every((tx) => tx.confidence !== 'Perlu Cek')) {
        setFilters((f) => (f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f));
      }
      return next;
    });
  }

  function handleSaveTransaction(
    id: string,
    updates: {
      item: string;
      category: ExpenseCategory;
      amount_idr: number;
      date: string;
      notes?: string;
      markVerified: boolean;
    }
  ) {
    setTransactions((prev) => {
      const next = prev.map((tx) =>
        tx.id === id
          ? {
              ...tx,
              item: updates.item,
              category: updates.category,
              amount_idr: updates.amount_idr,
              date: updates.date,
              notes: updates.notes,
              confidence: updates.markVerified ? ('Tinggi' as const) : tx.confidence,
            }
          : tx
      );
      if (next.every((tx) => tx.confidence !== 'Perlu Cek')) {
        setFilters((f) => (f.onlyNeedsReview ? { ...f, onlyNeedsReview: false } : f));
      }
      return next;
    });
    setEditingTransactionId(null);
  }

  function handleInspectNeedsReview() {
    const firstNeedsReview = transactions.find((tx) => tx.confidence === 'Perlu Cek');
    if (firstNeedsReview) {
      setEditingTransactionId(firstNeedsReview.id);
    }
  }

  function handleLoadSampleData() {
    const sample = createSampleTransactions();
    setTransactions(sample);
    setAiInsight(INITIAL_AI_INSIGHT);
    setFilters({
      search: '',
      category: 'Semua',
      source: 'Semua',
      onlyNeedsReview: false,
    });
  }

  function handleClearAllData() {
    setTransactions([]);
    setAiInsight(buildLocalSummaryInsight([]));
    setFilters({
      search: '',
      category: 'Semua',
      source: 'Semua',
      onlyNeedsReview: false,
    });
  }

  function handleToggleNeedsReviewFilter() {
    setFilters((prev) => {
      const nextOnlyReview = !prev.onlyNeedsReview;
      if (nextOnlyReview) {
        window.setTimeout(() => {
          document.getElementById('riwayat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      }
      return {
        ...prev,
        onlyNeedsReview: nextOnlyReview,
      };
    });
  }

  function handleExportCsv() {
    if (transactions.length === 0) return;
    const csvContent = generateTransactionsCsv(transactions);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spendly-pengeluaran-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header onExportCsv={handleExportCsv} hasTransactions={transactions.length > 0} />

      <main className="mx-auto max-w-[1240px] space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Page Heading */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance]">
              Pencatat Pengeluaran Harian
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Catat jajan warung, parkir tunai, hingga struk retail dalam hitungan detik tanpa
              mengisi formulir manual.
            </p>
          </div>
        </div>

        {/* KPI Bento Grid */}
        <KpiBentoGrid metrics={metrics} onInspectNeedsReview={handleInspectNeedsReview} />

        {/* AI Insight + Perlu Cek Warning */}
        <InsightAndReviewBanners
          insight={aiInsight}
          needsReviewCount={metrics.needsReviewCount}
          onlyNeedsReview={filters.onlyNeedsReview}
          onInspectNeedsReview={handleInspectNeedsReview}
          onToggleNeedsReviewFilter={handleToggleNeedsReviewFilter}
        />

        {/* Primary 2-Column Workspace: Multimodal Capture + Category Breakdown */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MultimodalInputPanel onAnalysisSuccess={handleAnalysisSuccess} />
          </div>
          <div className="lg:col-span-5">
            <CategoryChart breakdown={categoryBreakdown} />
          </div>
        </div>

        {/* Full-Width High-Density Transaction Ledger */}
        <TransactionTable
          transactions={filteredTransactions}
          totalUnfilteredCount={transactions.length}
          filters={filters}
          onFiltersChange={setFilters}
          onDeleteTransaction={handleDeleteTransaction}
          onEditTransaction={(tx) => setEditingTransactionId(tx.id)}
          onVerifyTransaction={handleVerifyTransaction}
          onLoadSampleData={handleLoadSampleData}
          onClearAllData={handleClearAllData}
        />
      </main>

      <EditTransactionModal
        transaction={editingTransaction}
        onClose={() => setEditingTransactionId(null)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      <footer className="mt-10 border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>Spendly — Pencatat Pengeluaran Harian AI Multimodal</span>
          <span>Data tersimpan otomatis di browser Anda · Tanpa login</span>
        </div>
      </footer>
    </div>
  );
}
