import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Mic,
  Pencil,
  Receipt,
  Type as TypeIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  FUNDING_SOURCES,
  TRANSACTION_TYPES,
  type AnalyzeApiResponse,
  type ExpenseTransaction,
  type FundingSource,
  type PageRoute,
  type TransactionCategory,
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
import { MultimodalInputPanel } from './MultimodalInputPanel';

interface CapturePageProps {
  defaultFundingSource: FundingSource;
  onAnalysisSuccess: (result: AnalyzeApiResponse) => Promise<ExpenseTransaction[]>;
  latestExtracted: ExpenseTransaction[];
  latestSummary: string | null;
  onSaveTransaction: (id: string, updates: TransactionEditPayload) => Promise<void> | void;
  onNavigate: (page: PageRoute) => void;
}

function ConfidenceStatus({ confidence }: { confidence: ExpenseTransaction['confidence'] }) {
  const { tConfidence } = useLanguage();
  if (confidence === 'Perlu Cek') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{tConfidence(confidence)}</span>
      </span>
    );
  }
  if (confidence === 'Sedang') {
    return (
      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
        {tConfidence(confidence)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{tConfidence(confidence)}</span>
    </span>
  );
}

export function CapturePage({
  defaultFundingSource,
  onAnalysisSuccess,
  latestExtracted,
  latestSummary,
  onSaveTransaction,
  onNavigate,
}: CapturePageProps) {
  const { language, t, tCategory, tFunding, tType } = useLanguage();
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Inline edit state for extracted result cards
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftType, setDraftType] = useState<TransactionType>('Pengeluaran');
  const [draftItem, setDraftItem] = useState('');
  const [draftCategory, setDraftCategory] = useState<TransactionCategory>('Makanan & Minuman');
  const [draftFunding, setDraftFunding] = useState<FundingSource>('Tunai');
  const [draftAmount, setDraftAmount] = useState('');
  const [draftDate, setDraftDate] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const hasLowConfidence = latestExtracted.some((tx) => tx.confidence === 'Perlu Cek');
  const extractedExpenseTotal = latestExtracted
    .filter((tx) => tx.type === 'Pengeluaran')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);
  const extractedIncomeTotal = latestExtracted
    .filter((tx) => tx.type === 'Pemasukan')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);

  function startInlineEdit(tx: ExpenseTransaction) {
    setEditingId(tx.id);
    setDraftType(tx.type);
    setDraftItem(tx.item);
    setDraftCategory(tx.category);
    setDraftFunding(tx.funding_source);
    setDraftAmount(String(tx.amount_idr));
    setDraftDate(tx.date);
    setDraftError(null);
  }

  function cancelInlineEdit() {
    setEditingId(null);
    setDraftError(null);
  }

  function handleDraftTypeChange(nextType: TransactionType) {
    setDraftType(nextType);
    const cats = getCategoriesForType(nextType);
    if (!cats.includes(draftCategory)) {
      setDraftCategory(cats[0]);
    }
  }

  async function submitInlineEdit(event: FormEvent, tx: ExpenseTransaction) {
    event.preventDefault();
    if (isSavingEdit) return;
    const cleanedItem = draftItem.trim();
    const numericAmount = Number(draftAmount.replace(/[^\d]/g, ''));
    if (!cleanedItem) {
      setDraftError(t.capture.itemRequiredError);
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setDraftError(t.capture.amountPositiveError);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draftDate)) {
      setDraftError(t.capture.dateInvalidError);
      return;
    }

    setIsSavingEdit(true);
    setDraftError(null);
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
      setEditingId(null);
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : t.capture.saveRowError);
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            {t.capture.eyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
            {t.capture.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.capture.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('riwayat')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <span>{t.capture.viewAllHistory}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MultimodalInputPanel
            defaultFundingSource={defaultFundingSource}
            onAnalysisSuccess={async (result) => {
              setEditingId(null);
              await onAnalysisSuccess(result);
            }}
            onAnalyzingChange={setIsAnalyzing}
          />
        </div>

        {/* Live Extraction Result Panel */}
        <section
          aria-labelledby="extraction-result-heading"
          data-testid="live-extraction-panel"
          className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-slate-800">
            <div>
              <h2
                id="extraction-result-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                {t.capture.resultsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isAnalyzing
                  ? t.capture.textSubmitting
                  : latestExtracted.length > 0
                    ? `${latestExtracted.length} ${t.capture.resultsCountSuffix}`
                    : t.capture.resultsEmptySub}
              </p>
            </div>

            {latestExtracted.length > 0 && !isAnalyzing && (
              <div className="text-right font-mono text-xs font-bold tabular-nums">
                {extractedIncomeTotal > 0 && (
                  <div className="text-emerald-600 dark:text-emerald-400">
                    +{formatIdr(extractedIncomeTotal)}
                  </div>
                )}
                {extractedExpenseTotal > 0 && (
                  <div className="text-rose-600 dark:text-rose-400">
                    -{formatIdr(extractedExpenseTotal)}
                  </div>
                )}
              </div>
            )}
          </div>

          {isAnalyzing ? (
            <div className="mt-5 space-y-3" aria-live="polite" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="h-4 w-36 rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="h-3 w-24 rounded bg-slate-200/80 dark:bg-slate-700/80" />
                    <div className="h-3 w-16 rounded bg-slate-200/80 dark:bg-slate-700/80" />
                  </div>
                </div>
              ))}
            </div>
          ) : latestExtracted.length > 0 ? (
            <div className="mt-4 space-y-4">
              {hasLowConfidence && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">{t.history.editModalNeedsReviewFallback}</p>
                </div>
              )}

              <div className="space-y-3">
                {latestExtracted.map((tx) => {
                  const isEditingThis = editingId === tx.id;
                  const draftCategories = getCategoriesForType(draftType);

                  return (
                    <article
                      key={tx.id}
                      data-testid="extracted-result-card"
                      className={`rounded-xl border p-4 transition-colors ${
                        isEditingThis
                          ? 'border-blue-400 bg-white shadow-sm dark:border-sky-500 dark:bg-slate-900'
                          : tx.confidence === 'Perlu Cek'
                            ? 'border-rose-200 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20'
                            : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/50'
                      }`}
                    >
                      {isEditingThis ? (
                        <form
                          onSubmit={(e) => submitInlineEdit(e, tx)}
                          data-testid="capture-inline-edit-form"
                          className="space-y-3"
                        >
                          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                            {TRANSACTION_TYPES.map((typeOption) => (
                              <button
                                key={typeOption}
                                type="button"
                                onClick={() => handleDraftTypeChange(typeOption)}
                                className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                                  draftType === typeOption
                                    ? typeOption === 'Pemasukan'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {tType(typeOption)}
                              </button>
                            ))}
                          </div>

                          <div>
                            <label className="sr-only" htmlFor={`cap-item-${tx.id}`}>
                              {t.history.editItemAria}
                            </label>
                            <input
                              id={`cap-item-${tx.id}`}
                              type="text"
                              value={draftItem}
                              onChange={(e) => {
                                setDraftItem(e.target.value);
                                setDraftError(null);
                              }}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="sr-only" htmlFor={`cap-amount-${tx.id}`}>
                                {t.history.editAmountAria}
                              </label>
                              <input
                                id={`cap-amount-${tx.id}`}
                                type="number"
                                min={0}
                                step={500}
                                value={draftAmount}
                                onChange={(e) => {
                                  setDraftAmount(e.target.value);
                                  setDraftError(null);
                                }}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="sr-only" htmlFor={`cap-date-${tx.id}`}>
                                {t.history.editDateAria}
                              </label>
                              <input
                                id={`cap-date-${tx.id}`}
                                type="date"
                                value={draftDate}
                                onChange={(e) => setDraftDate(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              aria-label={t.history.editCategoryAria}
                              value={draftCategory}
                              onChange={(e) =>
                                setDraftCategory(e.target.value as TransactionCategory)
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            >
                              {draftCategories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {tCategory(cat)}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label={t.history.editFundingAria}
                              value={draftFunding}
                              onChange={(e) => setDraftFunding(e.target.value as FundingSource)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            >
                              {FUNDING_SOURCES.map((fs) => (
                                <option key={fs} value={fs}>
                                  {tFunding(fs)}
                                </option>
                              ))}
                            </select>
                          </div>

                          {draftError && (
                            <p
                              role="alert"
                              className="text-[11px] font-medium text-rose-600 dark:text-rose-400"
                            >
                              {draftError}
                            </p>
                          )}

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={cancelInlineEdit}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              <span>{t.common.cancel}</span>
                            </button>
                            <button
                              type="submit"
                              disabled={isSavingEdit}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>{isSavingEdit ? t.common.saving : t.common.save}</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                  {tx.item}
                                </h3>
                                <TransactionTypeBadge type={tx.type} />
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span>{tCategory(tx.category)}</span>
                                <span aria-hidden="true">·</span>
                                <FundingSourceBadge source={tx.funding_source} />
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDateId(tx.date, language)}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                                tx.type === 'Pemasukan'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {formatSignedIdr(tx.amount_idr, tx.type)}
                            </span>
                          </div>

                          {tx.notes && (
                            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                              {tx.notes}
                            </p>
                          )}

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 dark:border-slate-700/60">
                            <ConfidenceStatus confidence={tx.confidence} />
                            <button
                              type="button"
                              onClick={() => startInlineEdit(tx)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {tx.confidence === 'Perlu Cek' ? t.common.review : t.common.edit}
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>

              {latestSummary && (
                <div
                  role="status"
                  data-testid="capture-inline-summary"
                  className="flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:border-sky-900/60 dark:bg-blue-950/35 dark:text-slate-200"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  <p>{latestSummary}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => onNavigate('riwayat')}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <span>{t.capture.manageInHistory}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {t.capture.emptyDesc}
              </p>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3">
                  <Mic
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {t.capture.tabAudio}
                    </p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {t.capture.audioIntro}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Receipt
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {t.capture.tabReceipt}
                    </p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {t.capture.receiptIntro}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <TypeIcon
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {t.capture.tabText}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      rb / k · seceng (1k) · goceng (5k) · ceban (10k) · jt
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
