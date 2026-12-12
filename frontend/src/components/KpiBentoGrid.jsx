import { formatIdr } from '../utils/expenseLogic';

export function KpiBentoGrid({ metrics, onInspectNeedsReview }) {
  const todayShare =
    metrics.totalAmountIdr > 0
      ? Math.round((metrics.todayAmountIdr / metrics.totalAmountIdr) * 100)
      : 0;

  return (
    <section id="ringkasan" aria-label="Ringkasan metrik pengeluaran" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col justify-between rounded-2xl bg-slate-900 p-5 text-white">
        <div className="text-xs font-medium text-slate-300">Total Pengeluaran</div>
        <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-white tabular-nums sm:text-[26px]">
          {formatIdr(metrics.totalAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <span className="font-mono tabular-nums">{metrics.transactionCount} transaksi</span>
          <span aria-hidden="true">·</span>
          <span>Tersimpan lokal</span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Pengeluaran Hari Ini</div>
        <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
          {formatIdr(metrics.todayAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums">{todayShare}%</span>
          <span aria-hidden="true">·</span>
          <span>dari total tercatat</span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Kategori Terbesar</div>
        <div className="mt-3 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
          {metrics.topCategory.name || 'Belum ada data'}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums">{formatIdr(metrics.topCategory.amountIdr)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{metrics.topCategory.sharePercent}% porsi</span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="text-xs font-medium text-slate-500">Rata-Rata Transaksi</div>
        <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
          {formatIdr(metrics.averageAmountIdr)}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          {metrics.needsReviewCount > 0 ? (
            <button
              type="button"
              onClick={onInspectNeedsReview}
              className="font-semibold text-amber-700 underline decoration-amber-400 underline-offset-2 hover:text-amber-900"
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
