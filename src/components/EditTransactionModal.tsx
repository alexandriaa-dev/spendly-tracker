import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Trash2, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  FUNDING_SOURCES,
  TRANSACTION_TYPES,
  type ExpenseTransaction,
  type FundingSource,
  type TransactionCategory,
  type TransactionType,
} from '../types';
import { formatIdr, getCategoriesForType } from '../utils/expenseLogic';

export interface TransactionEditPayload {
  type: TransactionType;
  item: string;
  category: TransactionCategory;
  funding_source: FundingSource;
  amount_idr: number;
  date: string;
  notes?: string;
  markVerified: boolean;
}

interface EditTransactionModalProps {
  transaction: ExpenseTransaction | null;
  onClose: () => void;
  onSave: (id: string, updates: TransactionEditPayload) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}

export function EditTransactionModal({
  transaction,
  onClose,
  onSave,
  onDelete,
}: EditTransactionModalProps) {
  const { language, t, tCategory, tFunding, tType, tSource, tConfidence } = useLanguage();

  const [txType, setTxType] = useState<TransactionType>('Pengeluaran');
  const [item, setItem] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('Makanan & Minuman');
  const [fundingSource, setFundingSource] = useState<FundingSource>('Tunai');
  const [amountInput, setAmountInput] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!transaction) return;
    setTxType(transaction.type);
    setItem(transaction.item);
    setCategory(transaction.category);
    setFundingSource(transaction.funding_source);
    setAmountInput(String(transaction.amount_idr));
    setDateValue(transaction.date);
    setNotes(transaction.notes ?? '');
    setValidationError(null);
  }, [transaction]);

  useEffect(() => {
    if (!transaction) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const isNeedsReview = transaction.confidence === 'Perlu Cek';
  const parsedAmount = Number(amountInput.replace(/[^\d]/g, ''));
  const availableCategories = getCategoriesForType(txType);

  function handleTypeChange(nextType: TransactionType) {
    setTxType(nextType);
    const nextCats = getCategoriesForType(nextType);
    if (!nextCats.includes(category)) {
      setCategory(nextCats[0]);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!transaction || isSubmitting || isDeleting) return;
    const trimmedItem = item.trim();
    if (!trimmedItem) {
      setValidationError(t.capture.itemRequiredError);
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setValidationError(t.capture.amountPositiveError);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      setValidationError(t.capture.dateInvalidError);
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);
    try {
      await onSave(transaction.id, {
        type: txType,
        item: trimmedItem,
        category,
        funding_source: fundingSource,
        amount_idr: Math.round(parsedAmount),
        date: dateValue,
        notes: notes.trim() || undefined,
        markVerified: true,
      });
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : t.capture.saveRowError);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteClick() {
    if (!transaction || isSubmitting || isDeleting) return;
    setIsDeleting(true);
    setValidationError(null);
    try {
      await onDelete(transaction.id);
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : t.common.dbDeleteError);
    } finally {
      setIsDeleting(false);
    }
  }

  const busy = isSubmitting || isDeleting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-tx-modal-title"
        data-testid="edit-transaction-modal"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-tx-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {isNeedsReview ? t.history.editModalVerifyTitle : t.history.editModalEditTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.history.editModalMetaPrefix} {tSource(transaction.source)} ·{' '}
              {t.history.editModalMetaStatus} {tConfidence(transaction.confidence)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isNeedsReview && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {transaction.notes
                ? `${t.history.editModalNotePrefix} ${transaction.notes}`
                : t.history.editModalNeedsReviewFallback}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Transaction Type Segmented Control */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.history.editModalTypeLabel}
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {TRANSACTION_TYPES.map((typeOption) => (
                <button
                  key={typeOption}
                  type="button"
                  onClick={() => handleTypeChange(typeOption)}
                  className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                    txType === typeOption
                      ? typeOption === 'Pemasukan'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tType(typeOption)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-tx-item"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t.history.editModalItemLabel}
            </label>
            <input
              id="edit-tx-item"
              type="text"
              value={item}
              placeholder={t.history.editModalItemPlaceholder}
              onChange={(e) => {
                setItem(e.target.value);
                setValidationError(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-tx-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.history.editModalAmountLabel}
              </label>
              <input
                id="edit-tx-amount"
                type="number"
                min={0}
                step={500}
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setValidationError(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {language === 'en' ? 'Preview:' : 'Pratinjau:'}{' '}
                {formatIdr(Number.isFinite(parsedAmount) ? parsedAmount : 0)}
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-tx-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.history.editModalDateLabel}
              </label>
              <input
                id="edit-tx-date"
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-tx-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.history.editModalCategoryLabel}
              </label>
              <select
                id="edit-tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {tCategory(cat)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-tx-funding"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.history.editModalFundingLabel}
              </label>
              <select
                id="edit-tx-funding"
                value={fundingSource}
                onChange={(e) => setFundingSource(e.target.value as FundingSource)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {FUNDING_SOURCES.map((fs) => (
                  <option key={fs} value={fs}>
                    {tFunding(fs)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-tx-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t.history.editModalNotesLabel}
            </label>
            <input
              id="edit-tx-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={240}
              placeholder={t.history.editModalNotesPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          {validationError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {validationError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDeleteClick()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isDeleting ? t.history.editModalDeleting : t.history.editModalDeleteBtn}</span>
            </button>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? t.common.saving
                    : isNeedsReview
                      ? language === 'en'
                        ? 'Save & Approve'
                        : 'Simpan & Tandai Sesuai'
                      : t.history.editModalSaveBtn}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
