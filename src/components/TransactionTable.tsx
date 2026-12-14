import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  Loader2,
  Mic,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Type as TypeIcon,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  INCOME_CATEGORIES,
  INPUT_SOURCES,
  TRANSACTION_TYPES,
  type ExpenseTransaction,
  type FundingSource,
  type InputSource,
  type TransactionCategory,
  type TransactionFilters,
  type TransactionType,
} from '../types';
import {
  formatDateId,
  formatIdr,
  formatSignedIdr,
  getCategoriesForType,
} from '../utils/expenseLogic';
import type { TransactionEditPayload } from './EditTransactionModal';
import { FundingSourceBadge, TransactionTypeBadge } from './FundingSourceBadge';

interface TransactionTableProps {
  transactions: ExpenseTransaction[];
  totalUnfilteredCount: number;
  needsReviewCount: number;
  isLoadingData?: boolean;
  isSeedingSample?: boolean;
  filters: TransactionFilters;
  onFiltersChange: (next: TransactionFilters) => void;
  onDeleteTransaction: (id: string) => Promise<void> | void;
  onSaveTransaction: (id: string, updates: TransactionEditPayload) => Promise<void> | void;
  onVerifyTransaction: (id: string) => Promise<void> | void;
  onLoadSampleData: () => void;
  onNavigateToCapture: () => void;
}

function SourceIndicator({ source }: { source: InputSource }) {
  const Icon = source === 'Suara' ? Mic : source === 'Struk' ? Receipt : TypeIcon;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap dark:text-slate-300">
      <Icon className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      <span>{source}</span>
    </span>
  );
}

function ConfidenceIndicator({ confidence }: { confidence: ExpenseTransaction['confidence'] }) {
  if (confidence === 'Perlu Cek') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 whitespace-nowrap dark:text-rose-400">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Perlu Cek</span>
      </span>
    );
  }
  if (confidence === 'Sedang') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 whitespace-nowrap dark:text-amber-400">
        <span>Sedang</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 whitespace-nowrap dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Tinggi</span>
    </span>
  );
}

export function TransactionTable({
  transactions,
  totalUnfilteredCount,
  needsReviewCount,
  isLoadingData = false,
  isSeedingSample = false,
  filters,
  onFiltersChange,
  onDeleteTransaction,
  onSaveTransaction,
  onVerifyTransaction,
  onLoadSampleData,
  onNavigateToCapture,
}: TransactionTableProps) {
  // Inline Row Edit state
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [draftType, setDraftType] = useState<TransactionType>('Pengeluaran');
  const [draftItem, setDraftItem] = useState('');
  const [draftCategory, setDraftCategory] = useState<TransactionCategory>('Makanan & Minuman');
  const [draftFunding, setDraftFunding] = useState<FundingSource>('Tunai');
  const [draftAmount, setDraftAmount] = useState('');
  const [draftDate, setDraftDate] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [isSavingRow, setIsSavingRow] = useState(false);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.type !== 'Semua' ||
    filters.category !== 'Semua' ||
    filters.source !== 'Semua' ||
    filters.fundingSource !== 'Semua' ||
    filters.onlyNeedsReview;

  function resetFilters() {
    onFiltersChange({
      search: '',
      type: 'Semua',
      category: 'Semua',
      source: 'Semua',
      fundingSource: 'Semua',
      onlyNeedsReview: false,
    });
  }

  function startInlineRowEdit(tx: ExpenseTransaction) {
    setEditingRowId(tx.id);
    setDraftType(tx.type);
    setDraftItem(tx.item);
    setDraftCategory(tx.category);
    setDraftFunding(tx.funding_source);
    setDraftAmount(String(tx.amount_idr));
    setDraftDate(tx.date);
    setInlineError(null);
  }

  function cancelInlineRowEdit() {
    setEditingRowId(null);
    setInlineError(null);
  }

  function handleDraftTypeChange(nextType: TransactionType) {
    setDraftType(nextType);
    const cats = getCategoriesForType(nextType);
    if (!cats.includes(draftCategory)) {
      setDraftCategory(cats[0]);
    }
  }

  async function saveInlineRowEdit(tx: ExpenseTransaction) {
    if (isSavingRow) return;
    const cleanedItem = draftItem.trim();
    const numericAmount = Number(draftAmount.replace(/[^\d]/g, ''));
    if (!cleanedItem) {
      setInlineError('Nama item tidak boleh kosong.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setInlineError('Nominal harus lebih besar dari Rp 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draftDate)) {
      setInlineError('Format tanggal tidak valid.');
      return;
    }

    setIsSavingRow(true);
    setInlineError(null);
    try {
      await onSaveTransaction(tx.id, {
        type: draftType,
        item: cleanedItem,
        category: draftCategory,
        funding_source: draftFunding,
        amount_idr: Math.round(numericAmount),
        date: draftDate,
        notes: tx.notes,
        markVerified: true,
      });
      setEditingRowId(null);
    } catch (err) {
      setInlineError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan transaksi.'
      );
    } finally {
      setIsSavingRow(false);
    }
  }

  const filteredIncomeTotal = transactions
    .filter((tx) => tx.type === 'Pemasukan')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);
  const filteredExpenseTotal = transactions
    .filter((tx) => tx.type === 'Pengeluaran')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);

  return (
    <section
      id="riwayat"
      aria-label="Daftar transaksi keuangan"
      className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90"
    >
      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/70 px-5 py-4 sm:px-6 dark:border-slate-800">
        {/* Row 1: Search + Category + Funding Source */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="search-transactions" className="sr-only">
              Cari transaksi
            </label>
            <input
              id="search-transactions"
              type="search"
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              placeholder="Cari item, kategori, sumber dana, atau catatan..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="filter-category" className="sr-only">
              Filter berdasarkan kategori
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  category: e.target.value as TransactionCategory | 'Semua',
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:focus:bg-slate-900"
            >
              <option value="Semua">Semua Kategori</option>
              <optgroup label="Pengeluaran">
                {EXPENSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Pemasukan">
                {INCOME_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="filter-funding-source" className="sr-only">
              Filter berdasarkan sumber dana
            </label>
            <select
              id="filter-funding-source"
              data-testid="filter-funding-source"
              value={filters.fundingSource}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  fundingSource: e.target.value as FundingSource | 'Semua',
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:focus:bg-slate-900"
            >
              <option value="Semua">Semua Sumber Dana</option>
              {FUNDING_SOURCES.map((fs) => (
                <option key={fs} value={fs}>
                  {fs}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Type Filter + Input Source Segmented Filter + Needs Review + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter tipe transaksi"
              className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            >
              {(['Semua', ...TRANSACTION_TYPES] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, type: t })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filters.type === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Filter sumber input"
              className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            >
              {(['Semua', ...INPUT_SOURCES] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, source: src })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filters.source === src
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {needsReviewCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  onFiltersChange({ ...filters, onlyNeedsReview: !filters.onlyNeedsReview })
                }
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filters.onlyNeedsReview
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Perlu Cek ({needsReviewCount})</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-sky-400 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Count & Filtered Subtotals sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-2.5 text-xs text-slate-500 sm:px-6 dark:border-slate-800/80 dark:text-slate-400">
        <span>
          Menampilkan{' '}
          <strong className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
            {transactions.length}
          </strong>{' '}
          dari{' '}
          <strong className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
            {totalUnfilteredCount}
          </strong>{' '}
          transaksi
        </span>
        {transactions.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            {filteredIncomeTotal > 0 && (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Masuk: +{formatIdr(filteredIncomeTotal)}
              </span>
            )}
            {filteredExpenseTotal > 0 && (
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                Keluar: -{formatIdr(filteredExpenseTotal)}
              </span>
            )}
          </div>
        )}
      </div>

      {inlineError && (
        <div
          role="alert"
          className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-medium text-rose-700 sm:px-6 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {inlineError}
        </div>
      )}

      {/* Table Body, Loading Skeleton, or Empty State */}
      {isLoadingData ? (
        <div className="space-y-3 p-5 sm:p-6" aria-busy="true" aria-live="polite">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
            />
          ))}
        </div>
      ) : totalUnfilteredCount === 0 ? (
        <div
          data-testid="empty-transactions-state"
          className="flex flex-col items-center justify-center px-6 py-14 text-center"
        >
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            Belum ada catatan transaksi
          </p>
          <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Catat pemasukan atau pengeluaran lewat rekaman suara, foto struk / bukti bayar, atau
            teks singkat di halaman Catat AI, atau muat data contoh.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateToCapture}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Catat Pengeluaran Pertama</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              disabled={isSeedingSample}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {isSeedingSample ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Memuat Data Contoh...</span>
                </>
              ) : (
                <>
                  <Database className="h-4 w-4" aria-hidden="true" />
                  <span>Muat Data Contoh</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Tidak ada transaksi yang cocok dengan filter
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Coba ubah kata kunci pencarian atau reset filter kategori, tipe, dan sumber dana.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Filter</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th scope="col" className="px-5 py-3 sm:pl-6">
                  Tanggal
                </th>
                <th scope="col" className="px-4 py-3">
                  Transaksi
                </th>
                <th scope="col" className="px-4 py-3">
                  Kategori
                </th>
                <th scope="col" className="px-4 py-3">
                  Sumber Dana
                </th>
                <th scope="col" className="px-4 py-3">
                  Input
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Nominal (Rp)
                </th>
                <th scope="col" className="px-5 py-3 text-right sm:pr-6">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/80">
              {transactions.map((tx) => {
                const isEditing = editingRowId === tx.id;
                const rowDraftCategories = getCategoriesForType(draftType);

                if (isEditing) {
                  return (
                    <tr
                      key={tx.id}
                      data-testid="transaction-row-editing"
                      className="bg-blue-50/55 dark:bg-blue-950/30"
                    >
                      <td className="px-5 py-3 sm:pl-6">
                        <input
                          type="date"
                          aria-label="Edit tanggal"
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          className="w-[132px] rounded-lg border border-blue-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            aria-label="Edit nama transaksi"
                            data-testid="inline-edit-item-input"
                            value={draftItem}
                            onChange={(e) => {
                              setDraftItem(e.target.value);
                              setInlineError(null);
                            }}
                            className="w-full min-w-[160px] rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                          />
                          <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                            {TRANSACTION_TYPES.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => handleDraftTypeChange(t)}
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                  draftType === t
                                    ? t === 'Pemasukan'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label="Edit kategori"
                          value={draftCategory}
                          onChange={(e) => setDraftCategory(e.target.value as TransactionCategory)}
                          className="w-full min-w-[140px] rounded-lg border border-blue-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        >
                          {rowDraftCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label="Edit sumber dana"
                          data-testid="inline-edit-funding-select"
                          value={draftFunding}
                          onChange={(e) => setDraftFunding(e.target.value as FundingSource)}
                          className="w-full min-w-[132px] rounded-lg border border-blue-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        >
                          {FUNDING_SOURCES.map((fs) => (
                            <option key={fs} value={fs}>
                              {fs}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <SourceIndicator source={tx.source} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-semibold text-blue-700 dark:text-sky-300 whitespace-nowrap">
                          Otomatis Tinggi
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          aria-label="Edit nominal Rupiah"
                          data-testid="inline-edit-amount-input"
                          value={draftAmount}
                          onChange={(e) => {
                            setDraftAmount(e.target.value);
                            setInlineError(null);
                          }}
                          className="w-[112px] rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap sm:pr-6">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            data-testid="inline-edit-save-btn"
                            disabled={isSavingRow}
                            onClick={() => void saveInlineRowEdit(tx)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSavingRow ? 'Menyimpan...' : 'Simpan'}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="inline-edit-cancel-btn"
                            onClick={cancelInlineRowEdit}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Batal</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={tx.id}
                    data-testid="transaction-row"
                    className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                      tx.confidence === 'Perlu Cek'
                        ? 'bg-rose-50/35 dark:bg-rose-950/15'
                        : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap sm:pl-6 dark:text-slate-400">
                      {formatDateId(tx.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startInlineRowEdit(tx)}
                          className="text-left font-semibold text-slate-900 transition-colors hover:text-blue-600 hover:underline dark:text-slate-100 dark:hover:text-sky-400"
                        >
                          {tx.item}
                        </button>
                        {tx.type === 'Pemasukan' && <TransactionTypeBadge type={tx.type} />}
                      </div>
                      {tx.notes && (
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {tx.category}
                    </td>
                    <td className="px-4 py-3.5">
                      <FundingSourceBadge source={tx.funding_source} />
                    </td>
                    <td className="px-4 py-3.5">
                      <SourceIndicator source={tx.source} />
                    </td>
                    <td className="px-4 py-3.5">
                      <ConfidenceIndicator confidence={tx.confidence} />
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                        tx.type === 'Pemasukan'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatSignedIdr(tx.amount_idr, tx.type)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap sm:pr-6">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {tx.confidence === 'Perlu Cek' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startInlineRowEdit(tx)}
                              aria-label={`Periksa transaksi '${tx.item}'`}
                              title="Edit & verifikasi langsung di baris ini"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Periksa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onVerifyTransaction(tx.id)}
                              aria-label={`Tandai transaksi '${tx.item}' sudah sesuai`}
                              title="Tandai sudah dicek"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Sesuai</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startInlineRowEdit(tx)}
                            aria-label={`Edit transaksi '${tx.item}'`}
                            title="Edit langsung di baris ini"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Hapus transaksi '${tx.item}'`}
                          title="Hapus transaksi"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
