import {
  CATEGORY_COLORS,
  CONFIDENCE_LEVELS,
  EXPENSE_CATEGORIES,
  type CategoryBreakdownItem,
  type ConfidenceLevel,
  type ExpenseCategory,
  type ExpenseTransaction,
  type InputSource,
  type KpiMetrics,
  type RawExtractedTransaction,
  type TransactionFilters,
} from '../types';

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}Rp ${formatted}`;
}

export function formatCompactIdr(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `Rp ${val} jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(amount / 1_000);
    return `Rp ${val} rb`;
  }
  return formatIdr(amount);
}

export function formatDateId(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, monthStr, dayStr] = match;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const monthIdx = Number(monthStr) - 1;
  const monthName = months[monthIdx] ?? monthStr;
  return `${Number(dayStr)} ${monthName} ${year}`;
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
  const secs = String(clamped % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function normalizeCategory(raw: string): ExpenseCategory {
  if ((EXPENSE_CATEGORIES as readonly string[]).includes(raw)) {
    return raw as ExpenseCategory;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('makan') || lower.includes('minum') || lower.includes('kopi')) {
    return 'Makanan & Minuman';
  }
  if (lower.includes('transport') || lower.includes('parkir') || lower.includes('bensin') || lower.includes('ojek')) {
    return 'Transportasi';
  }
  if (lower.includes('belanja') || lower.includes('pasar') || lower.includes('minimarket')) {
    return 'Belanja Harian';
  }
  if (lower.includes('tagihan') || lower.includes('listrik') || lower.includes('pulsa') || lower.includes('internet')) {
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return trimmed;
    }
  }
  return fallbackToday;
}

export function normalizeExtractedTransactions(
  rawList: RawExtractedTransaction[],
  source: InputSource,
  todayIso: string = getTodayIsoDate()
): ExpenseTransaction[] {
  const nowIso = new Date().toISOString();
  return rawList
    .filter((item) => item && typeof item.item === 'string' && item.item.trim().length > 0)
    .map((raw, index) => {
      const amount = Math.max(0, Math.round(Number(raw.amount_idr) || 0));
      const confidence = amount <= 0 ? 'Perlu Cek' : normalizeConfidence(raw.confidence);
      const trimmedNotes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
      return {
        id: `tx_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
        item: raw.item.trim(),
        category: normalizeCategory(raw.category ?? ''),
        amount_idr: amount,
        date: normalizeIsoDate(raw.date, todayIso),
        confidence,
        source,
        notes: trimmedNotes || undefined,
        createdAt: nowIso,
      };
    });
}

export function computeKpiMetrics(
  transactions: ExpenseTransaction[],
  todayIso: string = getTodayIsoDate()
): KpiMetrics {
  const totalAmountIdr = transactions.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const todayAmountIdr = transactions
    .filter((tx) => tx.date === todayIso)
    .reduce((sum, tx) => sum + tx.amount_idr, 0);
  const transactionCount = transactions.length;
  const averageAmountIdr = transactionCount > 0 ? Math.round(totalAmountIdr / transactionCount) : 0;
  const needsReviewCount = transactions.filter((tx) => tx.confidence === 'Perlu Cek').length;

  const breakdown = computeCategoryBreakdown(transactions);
  const top = breakdown[0];

  return {
    totalAmountIdr,
    todayAmountIdr,
    transactionCount,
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

export function computeCategoryBreakdown(
  transactions: ExpenseTransaction[]
): CategoryBreakdownItem[] {
  const total = transactions.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const grouped = new Map<ExpenseCategory, { amountIdr: number; count: number }>();

  for (const tx of transactions) {
    const existing = grouped.get(tx.category) ?? { amountIdr: 0, count: 0 };
    existing.amountIdr += tx.amount_idr;
    existing.count += 1;
    grouped.set(tx.category, existing);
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

export function filterTransactions(
  transactions: ExpenseTransaction[],
  filters: TransactionFilters
): ExpenseTransaction[] {
  const query = filters.search.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (filters.category !== 'Semua' && tx.category !== filters.category) {
      return false;
    }
    if (filters.source !== 'Semua' && tx.source !== filters.source) {
      return false;
    }
    if (filters.onlyNeedsReview && tx.confidence !== 'Perlu Cek') {
      return false;
    }
    if (query) {
      const haystack = `${tx.item} ${tx.category} ${tx.source} ${tx.notes ?? ''}`.toLowerCase();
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
    'Item Pengeluaran',
    'Kategori',
    'Nominal (IDR)',
    'Sumber Input',
    'Tingkat Keyakinan',
    'Catatan',
  ];

  const rows = transactions.map((tx) => [
    escapeCsvField(tx.date),
    escapeCsvField(tx.item),
    escapeCsvField(tx.category),
    escapeCsvField(tx.amount_idr),
    escapeCsvField(tx.source),
    escapeCsvField(tx.confidence),
    escapeCsvField(tx.notes ?? ''),
  ]);

  // UTF-8 BOM ensures Excel opens Indonesian characters cleanly
  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function buildLocalSummaryInsight(transactions: ExpenseTransaction[]): string {
  if (transactions.length === 0) {
    return 'Belum ada pengeluaran tercatat. Mulai rekam suara, unggah foto struk, atau ketik catatan singkat untuk melihat ringkasan otomatis.';
  }
  const metrics = computeKpiMetrics(transactions);
  const top = metrics.topCategory;
  if (!top.name) {
    return `Tercatat ${metrics.transactionCount} transaksi dengan total ${formatIdr(metrics.totalAmountIdr)}.`;
  }
  const reviewSentence =
    metrics.needsReviewCount > 0
      ? ` Ada ${metrics.needsReviewCount} item bertanda Perlu Cek yang sebaiknya diverifikasi kembali.`
      : ' Semua transaksi terdeteksi dengan keyakinan baik.';
  return `Pengeluaran terbesar saat ini ada di kategori ${top.name} (${top.sharePercent}% dari total ${formatIdr(metrics.totalAmountIdr)}).${reviewSentence}`;
}
