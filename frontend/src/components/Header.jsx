import { Download, Wallet } from 'lucide-react';

export function Header({ onExportCsv, hasTransactions }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#ringkasan"
          className="flex shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>Spendly</span>
        </a>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <a href="#ringkasan" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900">
            Ringkasan
          </a>
          <a href="#catat-cepat" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900">
            Catat Cepat
          </a>
          <a href="#analisis" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900">
            Analisis
          </a>
          <a href="#riwayat" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900">
            Riwayat
          </a>
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={!hasTransactions}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>
    </header>
  );
}
