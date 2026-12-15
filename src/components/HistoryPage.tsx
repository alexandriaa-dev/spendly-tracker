import { Download, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ExpenseTransaction, PageRoute, TransactionFilters } from '../types';
import type { TransactionEditPayload } from './EditTransactionModal';
import { TransactionTable } from './TransactionTable';

interface HistoryPageProps {
  transactions: ExpenseTransaction[];
  totalUnfilteredCount: number;
  needsReviewCount: number;
  isLoadingData: boolean;
  confirmBeforeDelete: boolean;
  filters: TransactionFilters;
  onFiltersChange: (next: TransactionFilters) => void;
  onDeleteTransaction: (id: string) => Promise<void> | void;
  onSaveTransaction: (id: string, updates: TransactionEditPayload) => Promise<void> | void;
  onVerifyTransaction: (id: string) => Promise<void> | void;
  onRequestClearAllData: () => void;
  onExportCsv: () => void;
  onNavigate: (page: PageRoute) => void;
}

export function HistoryPage({
  transactions,
  totalUnfilteredCount,
  needsReviewCount,
  isLoadingData,
  confirmBeforeDelete,
  filters,
  onFiltersChange,
  onDeleteTransaction,
  onSaveTransaction,
  onVerifyTransaction,
  onRequestClearAllData,
  onExportCsv,
  onNavigate,
}: HistoryPageProps) {
  const { t } = useLanguage();

  return (
    <div className="animate-page-enter space-y-6">
      {/* Page Header + Top Action Toolbar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            {t.history.eyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
            {t.history.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.history.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={totalUnfilteredCount === 0 || isLoadingData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.history.exportCsv}</span>
          </button>

          <button
            type="button"
            onClick={onRequestClearAllData}
            disabled={totalUnfilteredCount === 0 || isLoadingData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.history.clearData}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('catat')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.history.recordNew}</span>
          </button>
        </div>
      </div>

      {/* Full Responsive Transaction Table with Inline Edit */}
      <TransactionTable
        transactions={transactions}
        totalUnfilteredCount={totalUnfilteredCount}
        needsReviewCount={needsReviewCount}
        isLoadingData={isLoadingData}
        confirmBeforeDelete={confirmBeforeDelete}
        filters={filters}
        onFiltersChange={onFiltersChange}
        onDeleteTransaction={onDeleteTransaction}
        onSaveTransaction={onSaveTransaction}
        onVerifyTransaction={onVerifyTransaction}
        onNavigateToCapture={() => onNavigate('catat')}
      />
    </div>
  );
}
