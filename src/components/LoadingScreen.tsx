import { Wallet } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface LoadingScreenProps {
  variant: 'boot' | 'auth';
}

export function LoadingScreen({ variant }: LoadingScreenProps) {
  const { t } = useLanguage();
  const title = variant === 'boot' ? t.loading.bootTitle : t.loading.authTitle;
  const subtitle = variant === 'boot' ? t.loading.bootSubtitle : t.loading.authSubtitle;

  return (
    <div
      data-testid={variant === 'boot' ? 'loading-screen-boot' : 'loading-screen-auth'}
      role="status"
      aria-live="polite"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-white px-6 text-slate-900 transition-colors duration-200 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950/80 dark:text-slate-100"
    >
      {/* Subtle decorative radial accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl dark:bg-blue-500/15"
      />

      <div className="relative z-10 flex w-full max-w-xs flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/20">
          <Wallet className="h-7 w-7" aria-hidden="true" />
        </div>

        <span className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Spendly
        </span>

        {/* Smooth lightweight indeterminate progress bar */}
        <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
          <div className="animate-spendly-progress h-full w-20 rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600" />
        </div>

        <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">
          {title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
