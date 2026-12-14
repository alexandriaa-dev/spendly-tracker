import { Database, Download, Loader2, Plus, Trash2 } from 'lucide-react';
import type {
  ExpenseTransaction,
  PageRoute,
  TransactionFilters,
} from '../types';
import type { TransactionEditPayload } from './EditTransactionModal';
import { TransactionTable } from './TransactionTable';

interface HistoryPageProps {
  transactions: ExpenseTransaction[];
  totalUnfilteredCount: number;
  needsReviewCount: number;
  isLoadingData: boolean;
  isSeedingSample: boolean;
  filters: TransactionFilters;
  onFiltersChange: (next: TransactionFilters) => void;
  onDeleteTransaction: (id: string) => Promise<void> | void;
  onSaveTransaction: (id: string, updates: TransactionEditPayload) => Promise<void> | void;
  onVerifyTransaction: (id: string) => Promise<void> | void;
  onLoadSampleData: () => void;
  onRequestClearAllData: () => void;
  onExportCsv: () => void;
  onNavigate: (page: PageRoute) => void;
}

export function HistoryPage({
  transactions,
  totalUnfilteredCount,
  needsReviewCount,
  isLoadingData,
  isSeedingSample,
  filters,
  onFiltersChange,
  onDeleteTransaction,
  onSaveTransaction,
  onVerifyTransaction,
  onLoadSampleData,
  onRequestClearAllData,
  onExportCsv,
  onNavigate,
}: HistoryPageProps) {
  return (
    <div className="animate-page-enter space-y-6">
      {/* Page Header + Top Action Toolbar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            Buku Catatan Arus Kas
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
            Riwayat Transaksi
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cari, filter berdasarkan tipe, kategori, atau sumber dana, edit langsung di baris, dan ekspor CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={totalUnfilteredCount === 0 || isLoadingData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onLoadSampleData}
            disabled={isSeedingSample || isLoadingData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {isSeedingSample ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-sky-400" aria-hidden="true" />
                <span>Memuat Contoh...</span>
              </>
            ) : (
              <>
                <Database className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>Muat Data Contoh</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRequestClearAllData}
            disabled={totalUnfilteredCount === 0 || isLoadingData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kosongkan Data</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('catat')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Catat Baru</span>
          </button>
        </div>
      </div>

      {/* Full Responsive Transaction Table with Inline Edit */}
      <TransactionTable
        transactions={transactions}
        totalUnfilteredCount={totalUnfilteredCount}
        needsReviewCount={needsReviewCount}
        isLoadingData={isLoadingData}
        isSeedingSample={isSeedingSample}
        filters={filters}
        onFiltersChange={onFiltersChange}
        onDeleteTransaction={onDeleteTransaction}
        onSaveTransaction={onSaveTransaction}
        onVerifyTransaction={onVerifyTransaction}
        onLoadSampleData={onLoadSampleData}
        onNavigateToCapture={() => onNavigate('catat')}
      />
    </div>
  );
}
