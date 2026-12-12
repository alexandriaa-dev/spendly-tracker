import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  Mic,
  Pencil,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Type as TypeIcon,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INPUT_SOURCES,
  type ExpenseCategory,
  type ExpenseTransaction,
  type InputSource,
  type TransactionFilters,
} from '../types';
import { formatDateId, formatIdr } from '../utils/expenseLogic';

interface TransactionTableProps {
  transactions: ExpenseTransaction[];
  totalUnfilteredCount: number;
  filters: TransactionFilters;
  onFiltersChange: (next: TransactionFilters) => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (tx: ExpenseTransaction) => void;
  onVerifyTransaction: (id: string) => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

function SourceIndicator({ source }: { source: InputSource }) {
  const Icon = source === 'Suara' ? Mic : source === 'Struk' ? Receipt : TypeIcon;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      <span>{source}</span>
    </span>
  );
}

function ConfidenceIndicator({ confidence }: { confidence: ExpenseTransaction['confidence'] }) {
  if (confidence === 'Perlu Cek') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Perlu Cek</span>
      </span>
    );
  }
  if (confidence === 'Sedang') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
        <span>Sedang</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Tinggi</span>
    </span>
  );
}

export function TransactionTable({
  transactions,
  totalUnfilteredCount,
  filters,
  onFiltersChange,
  onDeleteTransaction,
  onEditTransaction,
  onVerifyTransaction,
  onLoadSampleData,
  onClearAllData,
}: TransactionTableProps) {
  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.category !== 'Semua' ||
    filters.source !== 'Semua' ||
    filters.onlyNeedsReview;

  function resetFilters() {
    onFiltersChange({
      search: '',
      category: 'Semua',
      source: 'Semua',
      onlyNeedsReview: false,
    });
  }

  return (
    <section
      id="riwayat"
      aria-labelledby="heading-riwayat"
      className="rounded-2xl border border-slate-200/90 bg-white"
    >
      {/* Section Header & Demo Data Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 p-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 id="heading-riwayat" className="text-base font-semibold text-slate-900">
            Riwayat Transaksi
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Menampilkan{' '}
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {transactions.length}
            </span>{' '}
            dari{' '}
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {totalUnfilteredCount}
            </span>{' '}
            pengeluaran tersimpan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadSampleData}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap"
          >
            <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Muat Data Contoh</span>
          </button>

          <button
            type="button"
            onClick={onClearAllData}
            disabled={totalUnfilteredCount === 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-600 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kosongkan Data</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search Input */}
          <div className="relative flex-1 sm:max-w-xs">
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
              placeholder="Cari item atau catatan..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div className="sm:w-52">
            <label htmlFor="filter-category" className="sr-only">
              Filter berdasarkan kategori
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  category: e.target.value as ExpenseCategory | 'Semua',
                })
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="Semua">Semua Kategori</option>
              {EXPENSE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Source Segmented Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter sumber input"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            {(['Semua', ...INPUT_SOURCES] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => onFiltersChange({ ...filters, source: src })}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filters.source === src
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {src}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Body or Empty State */}
      {totalUnfilteredCount === 0 ? (
        <div
          data-testid="empty-transactions-state"
          className="flex flex-col items-center justify-center px-6 py-14 text-center"
        >
          <p className="text-base font-semibold text-slate-900">Belum ada catatan pengeluaran</p>
          <p className="mt-1.5 max-w-md text-sm text-slate-500">
            Mulai catat transaksi lewat rekaman suara, foto struk, atau teks singkat di panel atas,
            atau muat data contoh untuk mencoba dashboard.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>Muat Data Contoh</span>
            </button>
            <a
              href="#catat-cepat"
              className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Catat Pengeluaran Baru
            </a>
          </div>
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Tidak ada transaksi yang cocok dengan filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba ubah kata kunci pencarian atau reset filter kategori dan sumber input.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Filter</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th scope="col" className="px-5 py-3 sm:pl-6">
                  Tanggal
                </th>
                <th scope="col" className="px-4 py-3">
                  Item Pengeluaran
                </th>
                <th scope="col" className="px-4 py-3">
                  Kategori
                </th>
                <th scope="col" className="px-4 py-3">
                  Sumber
                </th>
                <th scope="col" className="px-4 py-3">
                  Keyakinan
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Nominal
                </th>
                <th scope="col" className="px-5 py-3 text-right sm:pr-6">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {transactions.map((tx) => (
                <tr
                  key={tx.id}
                  data-testid="transaction-row"
                  className={`transition-colors hover:bg-slate-50/80 ${
                    tx.confidence === 'Perlu Cek' ? 'bg-amber-50/35' : ''
                  }`}
                >
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap sm:pl-6">
                    {formatDateId(tx.date)}
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="text-left font-medium text-slate-900 transition-colors hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      {tx.item}
                    </button>
                    {tx.notes && (
                      <div className="mt-0.5 text-xs text-slate-500">{tx.notes}</div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {tx.category}
                  </td>
                  <td className="px-4 py-3.5">
                    <SourceIndicator source={tx.source} />
                  </td>
                  <td className="px-4 py-3.5">
                    <ConfidenceIndicator confidence={tx.confidence} />
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatIdr(tx.amount_idr)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap sm:pr-6">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {tx.confidence === 'Perlu Cek' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Periksa transaksi '${tx.item}'`}
                            title="Periksa & edit nominal"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-600"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Periksa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onVerifyTransaction(tx.id)}
                            aria-label={`Tandai transaksi '${tx.item}' sudah sesuai`}
                            title="Tandai sudah dicek"
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-600"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sesuai</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit transaksi '${tx.item}'`}
                          title="Edit transaksi"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        aria-label={`Hapus transaksi '${tx.item}'`}
                        title="Hapus transaksi"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-rose-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
