import {
  CATEGORY_COLORS,
  CONFIDENCE_LEVELS,
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_SOURCE_COLORS,
  INCOME_CATEGORIES,
  INPUT_SOURCES,
  type CategoryBreakdownItem,
  type ConfidenceLevel,
  type DailySpendingPoint,
  type ExpenseCategory,
  type ExpenseTransaction,
  type FundingSource,
  type FundingSourceBreakdownItem,
  type IncomeCategory,
  type InputSource,
  type KpiMetrics,
  type Language,
  type RawExtractedTransaction,
  type SourceBreakdownItem,
  type TransactionCategory,
  type TransactionFilters,
  type TransactionType,
  type WeeklySummaryMetrics,
} from '../types';
import { translateCategory, translateFundingSource } from '../i18n/translations';

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function offsetIsoDate(daysAgo: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() - daysAgo);
  return getTodayIsoDate(d);
}

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}Rp ${formatted}`;
}

export function formatSignedIdr(amount: number, type?: TransactionType): string {
  if (type === 'Pemasukan') {
    return `+${formatIdr(Math.abs(amount))}`;
  }
  if (type === 'Pengeluaran') {
    return `-${formatIdr(Math.abs(amount))}`;
  }
  if (amount > 0) return `+${formatIdr(amount)}`;
  if (amount < 0) return `-${formatIdr(Math.abs(amount))}`;
  return formatIdr(0);
}

export function formatCompactIdr(amount: number, language: Language = 'id'): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const raw = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '');
    if (language === 'en') {
      return `${sign}Rp ${raw}M`;
    }
    return `${sign}Rp ${raw.replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return language === 'en' ? `${sign}Rp ${val}k` : `${sign}Rp ${val} rb`;
  }
  return formatIdr(amount);
}

export function formatDateId(isoDate: string, language: Language = 'id'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, monthStr, dayStr] = match;
  const months =
    language === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthIdx = Number(monthStr) - 1;
  const monthName = months[monthIdx] ?? monthStr;
  return `${Number(dayStr)} ${monthName} ${year}`;
}

export function formatShortDateId(isoDate: string, language: Language = 'id'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, , monthStr, dayStr] = match;
  const months =
    language === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthName = months[Number(monthStr) - 1] ?? monthStr;
  return `${Number(dayStr)} ${monthName}`;
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function getCategoriesForType(type: TransactionType): readonly TransactionCategory[] {
  return type === 'Pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function normalizeTransactionType(raw?: string): TransactionType {
  const lower = (raw ?? '').trim().toLowerCase();
  if (
    lower === 'pemasukan' ||
    lower === 'income' ||
    lower.includes('masuk') ||
    lower.includes('gaji') ||
    lower.includes('kiriman')
  ) {
    return 'Pemasukan';
  }
  return 'Pengeluaran';
}

export function normalizeFundingSource(
  raw?: string,
  fallback: FundingSource = 'Tunai'
): FundingSource {
  if (raw && (FUNDING_SOURCES as readonly string[]).includes(raw)) {
    return raw as FundingSource;
  }
  const lower = (raw ?? '').trim().toLowerCase();
  if (!lower) {
    return fallback;
  }
  if (
    lower.includes('qris') ||
    lower.includes('ewallet') ||
    lower.includes('e-wallet') ||
    lower.includes('gopay') ||
    lower.includes('ovo') ||
    lower.includes('dana') ||
    lower.includes('shopeepay') ||
    lower.includes('linkaja')
  ) {
    return 'QRIS / E-Wallet';
  }
  if (
    lower.includes('transfer') ||
    lower.includes('bank') ||
    lower.includes('bca') ||
    lower.includes('mandiri') ||
    lower.includes('bri') ||
    lower.includes('bni') ||
    lower.includes('seabank') ||
    lower.includes('jago') ||
    lower.includes('livin')
  ) {
    return 'Transfer Bank';
  }
  if (
    lower.includes('kartu') ||
    lower.includes('debit') ||
    lower.includes('kredit') ||
    lower.includes('card') ||
    lower.includes('visa') ||
    lower.includes('mastercard')
  ) {
    return 'Kartu Debit/Kredit';
  }
  if (lower.includes('tunai') || lower.includes('cash')) {
    return 'Tunai';
  }
  return fallback;
}

export function normalizeCategory(
  raw: string,
  type: TransactionType = 'Pengeluaran'
): TransactionCategory {
  if (type === 'Pemasukan') {
    if ((INCOME_CATEGORIES as readonly string[]).includes(raw)) {
      return raw as IncomeCategory;
    }
    const lower = (raw ?? '').toLowerCase();
    if (lower.includes('gaji') || lower.includes('freelance') || lower.includes('proyek') || lower.includes('fee') || lower.includes('honor')) {
      return 'Gaji & Freelance';
    }
    if (lower.includes('kirim') || lower.includes('saku') || lower.includes('ortu') || lower.includes('beasiswa') || lower.includes('hadiah')) {
      return 'Kiriman & Uang Saku';
    }
    if (lower.includes('jual') || lower.includes('bisnis') || lower.includes('omzet') || lower.includes('dagang') || lower.includes('toko')) {
      return 'Penjualan & Bisnis';
    }
    return 'Lainnya';
  }

  if ((EXPENSE_CATEGORIES as readonly string[]).includes(raw)) {
    return raw as ExpenseCategory;
  }
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('makan') || lower.includes('minum') || lower.includes('kopi')) {
    return 'Makanan & Minuman';
  }
  if (lower.includes('transport') || lower.includes('parkir') || lower.includes('bensin') || lower.includes('ojek')) {
    return 'Transportasi';
  }
  if (lower.includes('belanja') || lower.includes('pasar') || lower.includes('minimarket')) {
    return 'Belanja Harian';
  }
  if (lower.includes('tagihan') || lower.includes('listrik') || lower.includes('pulsa') || lower.includes('internet') || lower.includes('admin')) {
    return 'Tagihan & Utilitas';
  }
  if (lower.includes('hiburan') || lower.includes('gaya') || lower.includes('nonton')) {
    return 'Hiburan & Gaya Hidup';
  }
  return 'Produktivitas & Lainnya';
}

export function normalizeConfidence(raw?: string): ConfidenceLevel {
  if (raw && (CONFIDENCE_LEVELS as readonly string[]).includes(raw)) {
    return raw as ConfidenceLevel;
  }
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('tinggi') || lower.includes('high')) return 'Tinggi';
  if (lower.includes('cek') || lower.includes('low') || lower.includes('rendah')) return 'Perlu Cek';
  return 'Sedang';
}

export function normalizeIsoDate(raw?: string, fallbackToday: string = getTodayIsoDate()): string {
  if (!raw) return fallbackToday;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() + 1 === month &&
      parsed.getDate() === day
    ) {
      return trimmed;
    }
  }
  return fallbackToday;
}

export function normalizeInputSource(raw?: string): InputSource {
  if (raw && (INPUT_SOURCES as readonly string[]).includes(raw)) {
    return raw as InputSource;
  }
  return 'Teks';
}

export function migrateStoredTransactions(rawList: unknown[]): ExpenseTransaction[] {
  const today = getTodayIsoDate();
  return rawList
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const type = normalizeTransactionType(typeof entry.type === 'string' ? entry.type : undefined);
      const item = typeof entry.item === 'string' && entry.item.trim() ? entry.item.trim() : 'Transaksi';
      const category = normalizeCategory(typeof entry.category === 'string' ? entry.category : '', type);
      const funding_source = normalizeFundingSource(
        typeof entry.funding_source === 'string' ? entry.funding_source : undefined
      );
      const amount_idr = Math.max(0, Math.round(Number(entry.amount_idr) || 0));
      const date = normalizeIsoDate(typeof entry.date === 'string' ? entry.date : undefined, today);
      const confidence = normalizeConfidence(
        typeof entry.confidence === 'string' ? entry.confidence : undefined
      );
      const source = normalizeInputSource(typeof entry.source === 'string' ? entry.source : undefined);
      const notes = typeof entry.notes === 'string' && entry.notes.trim() ? entry.notes.trim() : undefined;
      const id =
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id
          : `tx_migrated_${Date.now()}_${idx}`;
      const createdAt =
        typeof entry.createdAt === 'string' && entry.createdAt.trim()
          ? entry.createdAt
          : new Date().toISOString();

      return {
        id,
        type,
        item,
        category,
        funding_source,
        amount_idr,
        date,
        confidence,
        source,
        notes,
        createdAt,
      };
    });
}

export function normalizeExtractedTransactions(
  rawList: RawExtractedTransaction[],
  source: InputSource,
  todayIso: string = getTodayIsoDate(),
  defaultFundingSource: FundingSource = 'Tunai'
): ExpenseTransaction[] {
  const nowIso = new Date().toISOString();
  return rawList
    .filter((item) => item && typeof item.item === 'string' && item.item.trim().length > 0)
    .map((raw, index) => {
      const type = normalizeTransactionType(raw.type);
      const amount = Math.max(0, Math.round(Number(raw.amount_idr) || 0));
      const confidence = amount <= 0 ? 'Perlu Cek' : normalizeConfidence(raw.confidence);
      const trimmedNotes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
      const resolvedDate =
        raw.has_explicit_date === false
          ? todayIso
          : normalizeIsoDate(raw.date, todayIso);
      return {
        id: `tx_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        item: raw.item.trim(),
        category: normalizeCategory(raw.category ?? '', type),
        funding_source: normalizeFundingSource(raw.funding_source, defaultFundingSource),
        amount_idr: amount,
        date: resolvedDate,
        confidence,
        source,
        notes: trimmedNotes || undefined,
        createdAt: nowIso,
      };
    });
}

export function computeCategoryBreakdown(
  transactions: ExpenseTransaction[]
): CategoryBreakdownItem[] {
  const expenses = transactions.filter((tx) => tx.type === 'Pengeluaran');
  const total = expenses.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const grouped = new Map<ExpenseCategory, { amountIdr: number; count: number }>();

  for (const tx of expenses) {
    const cat = normalizeCategory(tx.category, 'Pengeluaran') as ExpenseCategory;
    const existing = grouped.get(cat) ?? { amountIdr: 0, count: 0 };
    existing.amountIdr += tx.amount_idr;
    existing.count += 1;
    grouped.set(cat, existing);
  }

  return Array.from(grouped.entries())
    .map(([category, stats]) => ({
      category,
      amountIdr: stats.amountIdr,
      count: stats.count,
      sharePercent: total > 0 ? Math.round((stats.amountIdr / total) * 100) : 0,
      color: CATEGORY_COLORS[category],
    }))
    .sort((a, b) => b.amountIdr - a.amountIdr);
}

export function computeKpiMetrics(
  transactions: ExpenseTransaction[],
  todayIso: string = getTodayIsoDate()
): KpiMetrics {
  const incomes = transactions.filter((tx) => tx.type === 'Pemasukan');
  const expenses = transactions.filter((tx) => tx.type === 'Pengeluaran');

  const totalIncomeIdr = incomes.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const totalExpenseIdr = expenses.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const netCashflowIdr = totalIncomeIdr - totalExpenseIdr;

  const todayAmountIdr = expenses
    .filter((tx) => tx.date === todayIso)
    .reduce((sum, tx) => sum + tx.amount_idr, 0);

  const transactionCount = transactions.length;
  const expenseCount = expenses.length;
  const incomeCount = incomes.length;
  const averageAmountIdr = expenseCount > 0 ? Math.round(totalExpenseIdr / expenseCount) : 0;
  const needsReviewCount = transactions.filter((tx) => tx.confidence === 'Perlu Cek').length;

  const breakdown = computeCategoryBreakdown(transactions);
  const top = breakdown[0];

  return {
    totalIncomeIdr,
    totalExpenseIdr,
    netCashflowIdr,
    totalAmountIdr: totalExpenseIdr,
    todayAmountIdr,
    transactionCount,
    incomeCount,
    expenseCount,
    averageAmountIdr,
    topCategory: top
      ? {
          name: top.category,
          amountIdr: top.amountIdr,
          sharePercent: top.sharePercent,
        }
      : {
          name: null,
          amountIdr: 0,
          sharePercent: 0,
        },
    needsReviewCount,
  };
}

export function computeFundingSourceBreakdown(
  transactions: ExpenseTransaction[]
): FundingSourceBreakdownItem[] {
  const totalCount = transactions.length;
  const totalExpense = transactions
    .filter((tx) => tx.type === 'Pengeluaran')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);

  return FUNDING_SOURCES.map((fundingSource) => {
    const items = transactions.filter((tx) => tx.funding_source === fundingSource);
    const count = items.length;
    const expenseAmountIdr = items
      .filter((tx) => tx.type === 'Pengeluaran')
      .reduce((sum, tx) => sum + tx.amount_idr, 0);
    const incomeAmountIdr = items
      .filter((tx) => tx.type === 'Pemasukan')
      .reduce((sum, tx) => sum + tx.amount_idr, 0);
    const amountIdr = expenseAmountIdr + incomeAmountIdr;

    return {
      fundingSource,
      amountIdr,
      expenseAmountIdr,
      incomeAmountIdr,
      count,
      sharePercent: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
      expenseSharePercent:
        totalExpense > 0 ? Math.round((expenseAmountIdr / totalExpense) * 100) : 0,
      color: FUNDING_SOURCE_COLORS[fundingSource],
    };
  }).sort((a, b) => b.count - a.count || b.expenseAmountIdr - a.expenseAmountIdr);
}

export function filterLast7DaysTransactions(
  transactions: ExpenseTransaction[],
  todayIso: string = getTodayIsoDate()
): { items: ExpenseTransaction[]; startDateIso: string; endDateIso: string } {
  const parsedEnd = new Date(`${todayIso}T00:00:00`);
  const safeEnd = Number.isNaN(parsedEnd.getTime()) ? new Date() : parsedEnd;
  const startDateIso = offsetIsoDate(6, safeEnd);
  const endDateIso = getTodayIsoDate(safeEnd);

  const items = transactions.filter(
    (tx) => tx.date >= startDateIso && tx.date <= endDateIso
  );
  return { items, startDateIso, endDateIso };
}

export function computeWeeklySummary(
  transactions: ExpenseTransaction[],
  todayIso: string = getTodayIsoDate(),
  language: Language = 'id'
): WeeklySummaryMetrics {
  const { items, startDateIso, endDateIso } = filterLast7DaysTransactions(transactions, todayIso);
  const incomeIdr = items
    .filter((tx) => tx.type === 'Pemasukan')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);
  const expenseIdr = items
    .filter((tx) => tx.type === 'Pengeluaran')
    .reduce((sum, tx) => sum + tx.amount_idr, 0);
  const netCashflowIdr = incomeIdr - expenseIdr;

  const catBreakdown = computeCategoryBreakdown(items);
  const topCat = catBreakdown[0];

  const fundingBreakdown = computeFundingSourceBreakdown(items);
  const topFunding = fundingBreakdown.find((f) => f.count > 0) ?? null;

  let summaryText = '';
  if (items.length === 0) {
    summaryText =
      language === 'en'
        ? 'No transactions recorded in the last 7 days. Add income or expenses from Record Transaction to see your weekly cashflow.'
        : 'Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat Transaksi untuk melihat arus kas mingguan.';
  } else if (language === 'en') {
    const statusPhrase =
      netCashflowIdr > 0
        ? `your net cashflow is a surplus of ${formatIdr(netCashflowIdr)}`
        : netCashflowIdr < 0
          ? `expenses exceeded income by ${formatIdr(Math.abs(netCashflowIdr))}`
          : 'your income and expenses are evenly balanced';

    const catPhrase = topCat
      ? ` Top spending category was ${translateCategory(topCat.category, 'en')} (${formatIdr(topCat.amountIdr)} · ${topCat.sharePercent}%).`
      : '';

    const fundingPhrase = topFunding
      ? ` Most used funding source was ${translateFundingSource(topFunding.fundingSource, 'en')} (${topFunding.count} transactions).`
      : '';

    summaryText = `Over the last 7 days (${formatShortDateId(startDateIso, 'en')}–${formatShortDateId(endDateIso, 'en')}), ${statusPhrase}.${catPhrase}${fundingPhrase}`;
  } else {
    const statusPhrase =
      netCashflowIdr > 0
        ? `arus kas Anda surplus ${formatIdr(netCashflowIdr)}`
        : netCashflowIdr < 0
          ? `pengeluaran melebihi pemasukan sebesar ${formatIdr(Math.abs(netCashflowIdr))}`
          : 'pemasukan dan pengeluaran Anda seimbang';

    const catPhrase = topCat
      ? ` Pos belanja terbesar minggu ini ada di ${topCat.category} (${formatIdr(topCat.amountIdr)} · ${topCat.sharePercent}%).`
      : '';

    const fundingPhrase = topFunding
      ? ` Sumber dana paling sering dipakai adalah ${topFunding.fundingSource} (${topFunding.count} transaksi).`
      : '';

    summaryText = `Dalam 7 hari terakhir (${formatShortDateId(startDateIso, 'id')}–${formatShortDateId(endDateIso, 'id')}), ${statusPhrase}.${catPhrase}${fundingPhrase}`;
  }

  return {
    startDateIso,
    endDateIso,
    incomeIdr,
    expenseIdr,
    netCashflowIdr,
    transactionCount: items.length,
    topExpenseCategory: topCat
      ? { name: topCat.category, amountIdr: topCat.amountIdr, sharePercent: topCat.sharePercent }
      : { name: null, amountIdr: 0, sharePercent: 0 },
    topFundingSource: topFunding
      ? {
          name: topFunding.fundingSource,
          count: topFunding.count,
          sharePercent: topFunding.sharePercent,
        }
      : { name: null, count: 0, sharePercent: 0 },
    summaryText,
  };
}

export function filterTransactions(
  transactions: ExpenseTransaction[],
  filters: TransactionFilters
): ExpenseTransaction[] {
  const query = filters.search.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (filters.type !== 'Semua' && tx.type !== filters.type) {
      return false;
    }
    if (filters.category !== 'Semua' && tx.category !== filters.category) {
      return false;
    }
    if (filters.source !== 'Semua' && tx.source !== filters.source) {
      return false;
    }
    if (filters.fundingSource !== 'Semua' && tx.funding_source !== filters.fundingSource) {
      return false;
    }
    if (filters.onlyNeedsReview && tx.confidence !== 'Perlu Cek') {
      return false;
    }
    if (query) {
      const haystack = `${tx.item} ${tx.type} ${tx.category} ${tx.funding_source} ${tx.source} ${tx.notes ?? ''}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

function escapeCsvField(value: string | number | undefined): string {
  const raw = value === undefined || value === null ? '' : String(value);
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function generateTransactionsCsv(transactions: ExpenseTransaction[]): string {
  const headers = [
    'Tanggal',
    'Tipe',
    'Item Transaksi',
    'Kategori',
    'Sumber Dana',
    'Nominal (IDR)',
    'Sumber Input',
    'Tingkat Keyakinan',
    'Catatan',
  ];

  const rows = transactions.map((tx) => [
    escapeCsvField(tx.date),
    escapeCsvField(tx.type),
    escapeCsvField(tx.item),
    escapeCsvField(tx.category),
    escapeCsvField(tx.funding_source),
    escapeCsvField(tx.amount_idr),
    escapeCsvField(tx.source),
    escapeCsvField(tx.confidence),
    escapeCsvField(tx.notes ?? ''),
  ]);

  // UTF-8 BOM ensures Excel opens Indonesian characters cleanly
  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function buildLocalSummaryInsight(
  transactions: ExpenseTransaction[],
  language: Language = 'id'
): string {
  if (transactions.length === 0) {
    return language === 'en'
      ? 'No transactions recorded yet. Record a voice note, upload a receipt/QRIS screenshot, or type a quick note to see your automatic overview.'
      : 'Belum ada transaksi tercatat. Mulai rekam suara, unggah struk/bukti QRIS, atau ketik catatan singkat untuk melihat ringkasan otomatis.';
  }
  const metrics = computeKpiMetrics(transactions);
  const top = metrics.topCategory;

  if (language === 'en') {
    const cashflowClause =
      metrics.netCashflowIdr >= 0
        ? `Net cashflow remains positive at +${formatIdr(metrics.netCashflowIdr)}.`
        : `Expenses currently exceed income by ${formatIdr(Math.abs(metrics.netCashflowIdr))}.`;

    if (!top.name) {
      return `Logged ${metrics.transactionCount} transaction(s) totaling ${formatIdr(metrics.totalIncomeIdr)} in income. ${cashflowClause}`;
    }

    const reviewSentence =
      metrics.needsReviewCount > 0
        ? ` ${metrics.needsReviewCount} item(s) are flagged Needs Review for quick verification.`
        : '';
    return `Top spending is in ${translateCategory(top.name, 'en')} (${top.sharePercent}% of ${formatIdr(metrics.totalExpenseIdr)}). ${cashflowClause}${reviewSentence}`;
  }

  const cashflowClause =
    metrics.netCashflowIdr >= 0
      ? `Arus kas bersih masih surplus ${formatIdr(metrics.netCashflowIdr)}.`
      : `Pengeluaran melampaui pemasukan sebesar ${formatIdr(Math.abs(metrics.netCashflowIdr))}.`;

  if (!top.name) {
    return `Tercatat ${metrics.transactionCount} transaksi dengan total pemasukan ${formatIdr(metrics.totalIncomeIdr)}. ${cashflowClause}`;
  }

  const reviewSentence =
    metrics.needsReviewCount > 0
      ? ` Ada ${metrics.needsReviewCount} item bertanda Perlu Cek yang sebaiknya diverifikasi.`
      : '';
  return `Pengeluaran terbesar ada di kategori ${top.name} (${top.sharePercent}% dari ${formatIdr(metrics.totalExpenseIdr)}). ${cashflowClause}${reviewSentence}`;
}

export function computeDailySpending(
  transactions: ExpenseTransaction[],
  language: Language = 'id'
): DailySpendingPoint[] {
  const grouped = new Map<string, { amountIdr: number; incomeIdr: number; count: number }>();

  for (const tx of transactions) {
    const current = grouped.get(tx.date) ?? { amountIdr: 0, incomeIdr: 0, count: 0 };
    if (tx.type === 'Pemasukan') {
      current.incomeIdr += tx.amount_idr;
    } else {
      current.amountIdr += tx.amount_idr;
    }
    current.count += 1;
    grouped.set(tx.date, current);
  }

  return Array.from(grouped.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, stats]) => ({
      date,
      label: formatShortDateId(date, language),
      amountIdr: stats.amountIdr,
      incomeIdr: stats.incomeIdr,
      count: stats.count,
    }));
}

export function computeSourceBreakdown(
  transactions: ExpenseTransaction[]
): SourceBreakdownItem[] {
  const totalCount = transactions.length;
  const totalAmount = transactions.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const sources: InputSource[] = ['Suara', 'Struk', 'Teks'];

  return sources.map((source) => {
    const items = transactions.filter((tx) => tx.source === source);
    const count = items.length;
    const amountIdr = items.reduce((sum, tx) => sum + tx.amount_idr, 0);
    return {
      source,
      amountIdr,
      count,
      sharePercent: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
      amountSharePercent: totalAmount > 0 ? Math.round((amountIdr / totalAmount) * 100) : 0,
    };
  });
}

export type GreetingPeriod = 'pagi' | 'siang' | 'sore' | 'malam';

export interface RealtimeGreetingState {
  dateIso: string;
  dateLabel: string;
  timeLabel: string;
  hour: number;
  minute: number;
  period: GreetingPeriod;
}

export function getGreetingPeriod(hour: number = new Date().getHours()): GreetingPeriod {
  if (hour >= 4 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

export function getIndonesianTimeZoneAbbr(timeZone?: string): string | null {
  const tz =
    timeZone ??
    (typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : undefined);
  if (!tz) return null;
  if (tz === 'Asia/Jakarta' || tz === 'Asia/Pontianak') return 'WIB';
  if (tz === 'Asia/Makassar') return 'WITA';
  if (tz === 'Asia/Jayapura') return 'WIT';
  return null;
}

export function formatRealtimeClockId(now: Date = new Date(), timeZone?: string): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const tzAbbr = getIndonesianTimeZoneAbbr(timeZone);
  return tzAbbr ? `${hh}:${mm} ${tzAbbr}` : `${hh}:${mm}`;
}

export function getRealtimeGreetingState(
  now: Date = new Date(),
  timeZone?: string,
  language: Language = 'id'
): RealtimeGreetingState {
  const dateIso = getTodayIsoDate(now);
  const hour = now.getHours();
  const minute = now.getMinutes();
  return {
    dateIso,
    dateLabel: formatDateId(dateIso, language),
    timeLabel: formatRealtimeClockId(now, timeZone),
    hour,
    minute,
    period: getGreetingPeriod(hour),
  };
}

export function getIndonesianGreeting(hour: number = new Date().getHours()): string {
  const period = getGreetingPeriod(hour);
  if (period === 'pagi') return 'Selamat Pagi';
  if (period === 'siang') return 'Selamat Siang';
  if (period === 'sore') return 'Selamat Sore';
  return 'Selamat Malam';
}

export function resolveUserDisplayName(
  username?: string | null,
  email?: string | null
): string {
  const cleanedUsername = (username ?? '').trim();
  if (cleanedUsername) {
    return cleanedUsername;
  }
  const local = (email ?? '').split('@')[0]?.trim() || '';
  if (!local) return 'Pengguna';
  const firstSegment = local.split(/[._-]+/).filter(Boolean)[0] || local;
  return firstSegment.charAt(0).toUpperCase() + firstSegment.slice(1);
}

export function getDynamicIndonesianGreeting(
  displayName: string,
  hour: number = new Date().getHours(),
  randomSeed: number = Math.random(),
  language: Language = 'id'
): string {
  const safeName = displayName.trim() || (language === 'en' ? 'there' : 'Pengguna');
  const period = getGreetingPeriod(hour);
  let templates: string[];

  if (language === 'en') {
    if (period === 'pagi') {
      templates = [
        `Good morning, ${safeName}`,
        `Fresh start today, ${safeName}`,
        `Bright morning ahead, ${safeName}`,
        `Ready for the day, ${safeName}?`,
      ];
    } else if (period === 'siang') {
      templates = [
        `Good afternoon, ${safeName}`,
        `Hope your day is going smoothly, ${safeName}`,
        `Logged your lunch yet, ${safeName}?`,
        `Great day to stay on track, ${safeName}`,
      ];
    } else if (period === 'sore') {
      templates = [
        `Good afternoon, ${safeName}`,
        `Winding down the afternoon, ${safeName}`,
        `Time for a quick afternoon recap, ${safeName}`,
        `Enjoy your evening ahead, ${safeName}`,
      ];
    } else {
      templates = [
        `Good evening, ${safeName}`,
        `Calm evening, ${safeName}`,
        `Let's wrap up the day neatly, ${safeName}`,
        `Time for tonight's quick recap, ${safeName}`,
      ];
    }
  } else if (period === 'pagi') {
    templates = [
      `Selamat pagi, ${safeName}`,
      `Hari yang cerah, ${safeName}`,
      `Awali pagi dengan tenang, ${safeName}`,
      `Semangat pagi, ${safeName}`,
    ];
  } else if (period === 'siang') {
    templates = [
      `Selamat siang, ${safeName}`,
      `Hari yang cerah, ${safeName}`,
      `Semangat siang, ${safeName}`,
      `Sudah catat makan siang, ${safeName}?`,
    ];
  } else if (period === 'sore') {
    templates = [
      `Selamat sore, ${safeName}`,
      `Sore yang santai, ${safeName}`,
      `Waktunya rekap jajan sore, ${safeName}`,
      `Nikmati sore hari, ${safeName}`,
    ];
  } else {
    templates = [
      `Selamat malam, ${safeName}`,
      `Malam yang tenang, ${safeName}`,
      `Yuk tutup hari dengan rapi, ${safeName}`,
      `Waktunya rekap malam ini, ${safeName}`,
    ];
  }

  const clampedSeed = Number.isFinite(randomSeed)
    ? Math.min(0.999999, Math.max(0, randomSeed))
    : 0;
  const idx = Math.floor(clampedSeed * templates.length);
  return templates[idx] ?? templates[0];
}

export function buildDetailedFinancialObservations(
  transactions: ExpenseTransaction[],
  language: Language = 'id'
): string[] {
  if (transactions.length === 0) {
    return [
      language === 'en'
        ? 'No transaction data to analyze yet. Add your first record from Record Transaction.'
        : 'Belum ada data transaksi untuk dianalisis. Tambahkan catatan pertama lewat menu Catat Transaksi.',
    ];
  }

  const metrics = computeKpiMetrics(transactions);
  const fundingStats = computeFundingSourceBreakdown(transactions);
  const daily = computeDailySpending(transactions, language);

  const observations: string[] = [];

  if (metrics.topCategory.name) {
    observations.push(
      language === 'en'
        ? `Largest spending category is ${translateCategory(metrics.topCategory.name, 'en')} at ${formatIdr(metrics.topCategory.amountIdr)} (${metrics.topCategory.sharePercent}% of total expenses).`
        : `Pos belanja terbesar adalah ${metrics.topCategory.name} sebesar ${formatIdr(metrics.topCategory.amountIdr)} (${metrics.topCategory.sharePercent}% dari total pengeluaran).`
    );
  }

  const topFunding = fundingStats.find((f) => f.count > 0);
  if (topFunding) {
    observations.push(
      language === 'en'
        ? `Most frequently used funding source is ${translateFundingSource(topFunding.fundingSource, 'en')} (${topFunding.count} transactions · ${topFunding.sharePercent}%).`
        : `Sumber dana paling sering digunakan adalah ${topFunding.fundingSource} (${topFunding.count} transaksi · ${topFunding.sharePercent}%).`
    );
  }

  const expenseDays = daily.filter((d) => d.amountIdr > 0);
  if (expenseDays.length > 0) {
    const peakDay = [...expenseDays].sort((a, b) => b.amountIdr - a.amountIdr)[0];
    observations.push(
      language === 'en'
        ? `Highest single-day spending occurred on ${formatDateId(peakDay.date, 'en')} at ${formatIdr(peakDay.amountIdr)}.`
        : `Pengeluaran harian tertinggi terjadi pada ${formatDateId(peakDay.date, 'id')} sebesar ${formatIdr(peakDay.amountIdr)}.`
    );
  }

  if (metrics.totalIncomeIdr > 0) {
    const ratio = Math.round((metrics.totalExpenseIdr / metrics.totalIncomeIdr) * 100);
    observations.push(
      language === 'en'
        ? `Your expense-to-income ratio stands at ${ratio}% (net cashflow ${formatSignedIdr(metrics.netCashflowIdr)}).`
        : `Rasio pengeluaran terhadap pemasukan saat ini berada di angka ${ratio}% (arus kas bersih ${formatSignedIdr(metrics.netCashflowIdr)}).`
    );
  }

  return observations;
}
