import { AlertTriangle, Sparkles } from 'lucide-react';

interface InsightAndReviewBannersProps {
  insight: string;
  needsReviewCount: number;
  onlyNeedsReview: boolean;
  onInspectNeedsReview: () => void;
  onToggleNeedsReviewFilter: () => void;
}

export function InsightAndReviewBanners({
  insight,
  needsReviewCount,
  onlyNeedsReview,
  onInspectNeedsReview,
  onToggleNeedsReviewFilter,
}: InsightAndReviewBannersProps) {
  return (
    <div className="space-y-3">
      {/* AI Spending Insight */}
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-3.5 rounded-2xl border border-blue-200/80 bg-blue-50/60 px-5 py-4"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-blue-900">Ringkasan Cerdas AI</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{insight}</p>
        </div>
      </div>

      {/* Low-Confidence Verification Warning Banner */}
      {needsReviewCount > 0 && (
        <div
          role="alert"
          data-testid="needs-review-banner"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300/90 bg-amber-50/90 px-5 py-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Ada {needsReviewCount} transaksi bertanda Perlu Cek
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-900/90">
                Beberapa nominal dari foto struk buram atau audio kurang jelas perlu dipastikan
                kembali agar laporan tetap akurat.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onInspectNeedsReview}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 whitespace-nowrap"
            >
              Periksa Sekarang
            </button>
            <button
              type="button"
              onClick={onToggleNeedsReviewFilter}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-amber-400/80 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 whitespace-nowrap"
            >
              {onlyNeedsReview ? 'Tampilkan Semua' : 'Lihat di Tabel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
