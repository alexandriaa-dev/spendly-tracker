import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  CreditCard,
  Loader2,
  MessageSquareText,
  Mic,
  Plus,
  QrCode,
  Receipt,
  Send,
  Sparkles,
  Trash2,
  Type as TypeIcon,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AnalyticsChatMessage,
  CategoryBreakdownItem,
  DailySpendingPoint,
  FundingSource,
  FundingSourceBreakdownItem,
  KpiMetrics,
  PageRoute,
  SourceBreakdownItem,
  WeeklySummaryMetrics,
} from '../types';
import { formatCompactIdr, formatDateId, formatIdr } from '../utils/expenseLogic';
import { TANYA_SPENDLY_SUGGESTIONS } from '../utils/sampleData';

interface AnalyticsPageProps {
  metrics: KpiMetrics;
  weeklySummary: WeeklySummaryMetrics;
  categoryBreakdown: CategoryBreakdownItem[];
  fundingSourceBreakdown: FundingSourceBreakdownItem[];
  dailySpending: DailySpendingPoint[];
  sourceBreakdown: SourceBreakdownItem[];
  aiInsight: string;
  observations: string[];
  onAskAnalytics: (question: string) => Promise<string>;
  onNavigate: (page: PageRoute) => void;
}

const SOURCE_META = {
  Suara: {
    icon: Mic,
    barColor: 'bg-blue-600 dark:bg-blue-500',
    description: 'Rekaman suara langsung atau unggahan audio',
  },
  Struk: {
    icon: Receipt,
    barColor: 'bg-sky-500 dark:bg-sky-400',
    description: 'Struk kertas & screenshot QRIS / e-wallet / m-banking',
  },
  Teks: {
    icon: TypeIcon,
    barColor: 'bg-teal-600 dark:bg-teal-400',
    description: 'Catatan singkat bahasa sehari-hari',
  },
} as const;

const FUNDING_ICONS: Record<FundingSource, typeof Banknote> = {
  Tunai: Banknote,
  'QRIS / E-Wallet': QrCode,
  'Transfer Bank': Building2,
  'Kartu Debit/Kredit': CreditCard,
};

function FormattedAiReply({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
      {lines.map((line, idx) => {
        const isBullet = /^[-•*]\s+/.test(line);
        const cleanLine = isBullet ? line.replace(/^[-•*]\s+/, '') : line;
        const normalizedText = cleanLine.replace(/\*\*(.+?)\*\*/g, '$1');

        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-sky-400"
                aria-hidden="true"
              />
              <span>{normalizedText}</span>
            </div>
          );
        }
        return <p key={idx}>{normalizedText}</p>;
      })}
    </div>
  );
}

export function AnalyticsPage({
  metrics,
  weeklySummary,
  categoryBreakdown,
  fundingSourceBreakdown,
  dailySpending,
  sourceBreakdown,
  aiInsight,
  observations,
  onAskAnalytics,
  onNavigate,
}: AnalyticsPageProps) {
  const [chartMode, setChartMode] = useState<'daily' | 'category'>('daily');

  // "Tanya Spendly" Q&A state
  const [questionInput, setQuestionInput] = useState('');
  const [chatMessages, setChatMessages] = useState<AnalyticsChatMessage[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const isEmpty = metrics.transactionCount === 0;

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isAsking) return;

    setChatError(null);
    const userMsg: AnalyticsChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setQuestionInput('');
    setIsAsking(true);

    try {
      const answer = await onAskAnalytics(trimmed);
      const assistantMsg: AnalyticsChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: answer,
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Gagal mendapatkan jawaban dari Tanya Spendly. Silakan coba lagi.'
      );
    } finally {
      setIsAsking(false);
    }
  }

  function handleChatFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitQuestion(questionInput);
  }

  return (
    <div className="animate-page-enter space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            Laporan &amp; Analitik AI
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
            Analitik &amp; Ringkasan
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tanya Spendly langsung atas data transaksi Anda, pantau tren harian, kategori, dan sumber dana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Masuk:{' '}
            <strong className="font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              +{formatIdr(metrics.totalIncomeIdr)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Keluar:{' '}
            <strong className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
              -{formatIdr(metrics.totalExpenseIdr)}
            </strong>
          </span>
        </div>
      </div>

      {isEmpty ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/90 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/90">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            Belum ada data untuk dianalisis
          </p>
          <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Tambahkan minimal satu transaksi melalui suara, struk/bukti bayar, atau teks singkat
            untuk menggunakan Tanya Spendly dan melihat grafik analitik.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catat')}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Catat Transaksi</span>
          </button>
        </section>
      ) : (
        <>
          {/* "Tanya Spendly" Interactive AI Analytics Chat Panel */}
          <section
            aria-labelledby="tanya-spendly-title"
            data-testid="tanya-spendly-panel"
            className="rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/95"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/70 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                  <MessageSquareText className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="tanya-spendly-title"
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    Tanya Spendly
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Tanyakan apa saja soal pemasukan, pengeluaran, kategori, atau sumber dana dari{' '}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {metrics.transactionCount}
                    </span>{' '}
                    transaksi Anda — dijawab dengan angka Rupiah nyata.
                  </p>
                </div>
              </div>

              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setChatMessages([]);
                    setChatError(null);
                  }}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bersihkan Chat</span>
                </button>
              )}
            </div>

            {/* 4 Starter Question Chips */}
            <div className="mt-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Pertanyaan populer sekali klik:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TANYA_SPENDLY_SUGGESTIONS.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`tanya-chip-${idx}`}
                    disabled={isAsking}
                    onClick={() => void submitQuestion(suggestion)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/80 hover:text-blue-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:bg-slate-800"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Conversation Feed */}
            {chatMessages.length > 0 && (
              <div
                data-testid="tanya-spendly-messages"
                className="mt-4 max-h-[340px] space-y-3 overflow-y-auto rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50"
              >
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    data-testid={msg.role === 'assistant' ? 'tanya-ai-reply' : 'tanya-user-msg'}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[82%] ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-xs font-medium text-white'
                          : 'border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      {msg.role === 'assistant' ? (
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-sky-400">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            <span>Spendly AI</span>
                          </div>
                          <FormattedAiReply text={msg.content} />
                        </div>
                      ) : (
                        <p className="leading-relaxed">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))}

                {isAsking && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-sky-400" aria-hidden="true" />
                      <span>Menghitung &amp; menganalisis data transaksi Anda...</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {chatError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>{chatError}</span>
              </div>
            )}

            {/* Question Input Form */}
            <form onSubmit={handleChatFormSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <label htmlFor="tanya-spendly-input" className="sr-only">
                Ajukan pertanyaan ke Tanya Spendly
              </label>
              <input
                id="tanya-spendly-input"
                data-testid="tanya-spendly-input"
                type="text"
                maxLength={600}
                value={questionInput}
                onChange={(e) => {
                  setQuestionInput(e.target.value);
                  if (chatError) setChatError(null);
                }}
                placeholder='Tanya bebas, misal: "Berapa pengeluaran lewat QRIS minggu ini?"'
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50/60 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
              />
              <button
                type="submit"
                data-testid="tanya-spendly-submit"
                disabled={isAsking || !questionInput.trim()}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 whitespace-nowrap"
              >
                {isAsking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menjawab...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Tanya AI</span>
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Row 1: Daily / Category Bar Chart + Distribusi Sumber Dana */}
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Bar Chart Card */}
            <section
              aria-labelledby="analytics-bar-title"
              className="flex flex-col rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2
                    id="analytics-bar-title"
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    {chartMode === 'daily'
                      ? 'Perbandingan Pengeluaran Harian'
                      : 'Perbandingan per Kategori'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {chartMode === 'daily'
                      ? 'Akumulasi pengeluaran harian (periode 7 hari aktif)'
                      : 'Nominal pengeluaran dari kategori tertinggi ke terendah'}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Pilih tampilan grafik"
                  className="inline-flex self-start rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => setChartMode('daily')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      chartMode === 'daily'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    Per Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('category')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      chartMode === 'category'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    Per Kategori
                  </button>
                </div>
              </div>

              <div className="mt-6 h-[270px] w-full">
                {chartMode === 'daily' ? (
                  <ResponsiveContainer width="100%" height={270}>
                    <BarChart
                      data={dailySpending}
                      margin={{ top: 14, right: 12, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="rgba(148, 163, 184, 0.22)"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 12, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(val) => formatCompactIdr(Number(val))}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        width={78}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
                        formatter={(value) => [formatIdr(Number(value ?? 0)), 'Pengeluaran']}
                        contentStyle={{
                          backgroundColor: '#0F172A',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#38BDF8', fontFamily: 'JetBrains Mono, monospace' }}
                      />
                      <Bar
                        dataKey="amountIdr"
                        fill="#2563EB"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={48}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height={270}>
                    <BarChart
                      data={categoryBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="rgba(148, 163, 184, 0.22)"
                      />
                      <XAxis
                        type="number"
                        tickFormatter={(val) => formatCompactIdr(Number(val))}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="category"
                        width={142}
                        tick={{ fontSize: 12, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
                        formatter={(value) => [formatIdr(Number(value ?? 0)), 'Total Kategori']}
                        contentStyle={{
                          backgroundColor: '#0F172A',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#38BDF8', fontFamily: 'JetBrains Mono, monospace' }}
                      />
                      <Bar
                        dataKey="amountIdr"
                        radius={[0, 8, 8, 0]}
                        barSize={24}
                        isAnimationActive={false}
                      >
                        {categoryBreakdown.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            {/* Distribusi Sumber Dana Card */}
            <section
              aria-labelledby="analytics-funding-title"
              data-testid="funding-source-breakdown-card"
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div>
                <h2
                  id="analytics-funding-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Distribusi Sumber Dana
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Proporsi transaksi lintas Tunai, QRIS / E-Wallet, Transfer Bank, dan Kartu
                </p>

                <div className="mt-6 space-y-4">
                  {fundingSourceBreakdown.map((item) => {
                    const Icon = FUNDING_ICONS[item.fundingSource];
                    return (
                      <div key={item.fundingSource}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              style={{ color: item.color }}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {item.fundingSource}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.count} transaksi ({item.sharePercent}%)
                              </p>
                            </div>
                          </div>

                          <div className="text-right font-mono tabular-nums">
                            {item.expenseAmountIdr > 0 && (
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                -{formatIdr(item.expenseAmountIdr)}
                              </p>
                            )}
                            {item.incomeAmountIdr > 0 && (
                              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                +{formatIdr(item.incomeAmountIdr)}
                              </p>
                            )}
                            {item.expenseAmountIdr === 0 && item.incomeAmountIdr === 0 && (
                              <p className="text-xs text-slate-400">Rp 0</p>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(item.sharePercent, item.count > 0 ? 4 : 0)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                7 hari terakhir ({formatDateId(weeklySummary.startDateIso)} –{' '}
                {formatDateId(weeklySummary.endDateIso)}): arus kas bersih{' '}
                <strong className="font-mono text-slate-800 tabular-nums whitespace-nowrap dark:text-slate-200">
                  {weeklySummary.netCashflowIdr > 0
                    ? `+${formatIdr(weeklySummary.netCashflowIdr)}`
                    : formatIdr(weeklySummary.netCashflowIdr)}
                </strong>
                .
              </p>
            </section>
          </div>

          {/* Row 2: Category Progress Bars + Input Methods & Concise AI Summary */}
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Category Progress Bars + Input Methods */}
            <div className="space-y-6 lg:col-span-7">
              <section
                aria-labelledby="analytics-progress-title"
                className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <h2
                  id="analytics-progress-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Porsi Belanja per Kategori
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Persentase kontribusi tiap kategori terhadap total pengeluaran
                </p>

                <div className="mt-5 space-y-4">
                  {categoryBreakdown.map((item) => (
                    <div key={item.category}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {item.category}
                          </span>
                          <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                            {item.count} transaksi
                          </span>
                        </div>
                        <div className="flex shrink-0 items-baseline gap-2.5 font-mono tabular-nums">
                          <span className="text-xs font-semibold text-blue-600 dark:text-sky-400">
                            {item.sharePercent}%
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {formatIdr(item.amountIdr)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.sharePercent, 3)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section
                aria-labelledby="analytics-source-title"
                className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <h2
                  id="analytics-source-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Penggunaan Metode Input Multimodal
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Perbandingan pencatatan melalui Suara, Struk / Bukti Bayar, dan Teks
                </p>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {sourceBreakdown.map((item) => {
                    const meta = SOURCE_META[item.source];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={item.source}
                        className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.source}
                          </span>
                        </div>
                        <p className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
                          {item.count}x{' '}
                          <span className="text-xs font-medium text-slate-400">
                            ({item.sharePercent}%)
                          </span>
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                          <div
                            className={`h-full rounded-full ${meta.barColor}`}
                            style={{ width: `${Math.max(item.sharePercent, item.count > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Concise AI Financial Summary Card */}
            <section
              aria-labelledby="analytics-ai-summary-title"
              className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 text-white shadow-sm lg:col-span-5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <h2 id="analytics-ai-summary-title">Ringkasan Keuangan AI</h2>
                </div>

                <p className="mt-3.5 text-sm leading-relaxed font-medium text-slate-100">
                  {aiInsight}
                </p>

                <ul className="mt-5 space-y-3 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-300">
                  {observations.map((obs, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('catat')}
                className="mt-6 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Catatan Transaksi</span>
              </button>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
