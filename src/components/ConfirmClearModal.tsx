import { useEffect } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface ConfirmClearModalProps {
  isOpen: boolean;
  transactionCount: number;
  isClearing?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmClearModal({
  isOpen,
  transactionCount,
  isClearing = false,
  onCancel,
  onConfirm,
}: ConfirmClearModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen || isClearing) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isClearing, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!isClearing) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-clear-title"
        data-testid="confirm-clear-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="confirm-clear-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {t.history.clearModalTitle}
            </h2>
          </div>
          <button
            type="button"
            disabled={isClearing}
            onClick={onCancel}
            aria-label={t.common.close}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t.history.clearModalDescPrefix}{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
            {transactionCount}
          </span>{' '}
          {t.history.clearModalDescSuffix}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isClearing}
            onClick={onCancel}
            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={isClearing}
            onClick={onConfirm}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
          >
            {isClearing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{t.history.clearModalClearing}</span>
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.history.clearModalConfirm}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
