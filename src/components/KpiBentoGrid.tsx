import type { KpiMetrics } from '../types';
import { formatIdr } from '../utils/expenseLogic';

interface KpiBentoGridProps {
  metrics: KpiMetrics;
  onInspectNeedsReview?: () => void;
}

export function KpiBentoGrid({ metrics, onInspectNeedsReview }: KpiBentoGridProps) {
  const todayShare =
    metrics.totalAmountIdr > 0
      ? Math.round((metrics.todayAmountIdr / metrics.totalAmountIdr) * 100)
      : 0;

  return (
    <section
      id="ringkasan"
      aria-label="Ringkasan metrik pengeluaran"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* Card 1: Dominant dark-blue fintech anchor */}
      <div className="flex flex-col justify-between rounded-2xl bg-slate-900 p-5 text-white">
        <div className="text-xs font-medium text-slate-300">Total Pengeluaran</div>
        <div
          data-testid="kpi-total-amount"
          className="mt-3 font-mono text-2xl font-semibold tracking-tight text-white tabular-nums sm:text-[26px]"
        >
          {formatIdr(metrics.totalAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <span data-testid="kpi-tx-count" className="font-mono tabular-nums">
            {metrics.transactionCount} transaksi
          </span>
          <span aria-hidden="true">·</span>
          <span>Tersimpan lokal</span>
        </div>
      </div>

      {/* Card 2: Today's spending */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Pengeluaran Hari Ini</div>
        <div
          data-testid="kpi-today-amount"
          className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-[26px]"
        >
          {formatIdr(metrics.todayAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums">{todayShare}%</span>
          <span aria-hidden="true">·</span>
          <span>dari total tercatat</span>
        </div>
      </div>

      {/* Card 3: Top category */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Kategori Terbesar</div>
        <div
          data-testid="kpi-top-category"
          className="mt-3 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl"
          title={metrics.topCategory.name ?? 'Belum ada data'}
        >
          {metrics.topCategory.name ?? 'Belum ada data'}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums">
            {formatIdr(metrics.topCategory.amountIdr)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{metrics.topCategory.sharePercent}% porsi</span>
        </div>
      </div>

      {/* Card 4: Average per transaction & verification cue */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Rata-Rata Transaksi</div>
        <div
          data-testid="kpi-average-amount"
          className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-[26px]"
        >
          {formatIdr(metrics.averageAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          {metrics.needsReviewCount > 0 ? (
            <button
              type="button"
              onClick={onInspectNeedsReview}
              className="font-semibold text-amber-700 underline decoration-amber-400 underline-offset-2 transition-colors hover:text-amber-900 focus-visible:outline-2 focus-visible:outline-amber-700"
            >
              {metrics.needsReviewCount} item perlu verifikasi
            </button>
          ) : (
            <span>Semua entri terverifikasi</span>
          )}
        </div>
      </div>
    </section>
  );
}
