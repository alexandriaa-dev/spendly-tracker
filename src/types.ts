export type ExpenseCategory =
  | 'Makanan & Minuman'
  | 'Transportasi'
  | 'Belanja Harian'
  | 'Tagihan & Utilitas'
  | 'Hiburan & Gaya Hidup'
  | 'Produktivitas & Lainnya';

export type ConfidenceLevel = 'Tinggi' | 'Sedang' | 'Perlu Cek';

export type InputSource = 'Suara' | 'Struk' | 'Teks';

export interface ExpenseTransaction {
  id: string;
  item: string;
  category: ExpenseCategory;
  amount_idr: number;
  date: string; // YYYY-MM-DD
  confidence: ConfidenceLevel;
  source: InputSource;
  notes?: string;
  createdAt: string; // ISO timestamp
}

export interface RawExtractedTransaction {
  item: string;
  category: string;
  amount_idr: number;
  date?: string;
  confidence?: string;
  notes?: string | null;
}

export interface AnalyzeApiResponse {
  transactions: RawExtractedTransaction[];
  summary_insight: string;
  source: InputSource;
}

export interface KpiMetrics {
  totalAmountIdr: number;
  todayAmountIdr: number;
  transactionCount: number;
  averageAmountIdr: number;
  topCategory: {
    name: ExpenseCategory | null;
    amountIdr: number;
    sharePercent: number;
  };
  needsReviewCount: number;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amountIdr: number;
  count: number;
  sharePercent: number;
  color: string;
}

export interface TransactionFilters {
  search: string;
  category: ExpenseCategory | 'Semua';
  source: InputSource | 'Semua';
  onlyNeedsReview: boolean;
}

export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  'Makanan & Minuman',
  'Transportasi',
  'Belanja Harian',
  'Tagihan & Utilitas',
  'Hiburan & Gaya Hidup',
  'Produktivitas & Lainnya',
] as const;

export const CONFIDENCE_LEVELS: readonly ConfidenceLevel[] = [
  'Tinggi',
  'Sedang',
  'Perlu Cek',
] as const;

export const INPUT_SOURCES: readonly InputSource[] = [
  'Suara',
  'Struk',
  'Teks',
] as const;

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'Makanan & Minuman': '#1D4ED8',
  'Transportasi': '#0284C7',
  'Belanja Harian': '#0F766E',
  'Tagihan & Utilitas': '#475569',
  'Hiburan & Gaya Hidup': '#4338CA',
  'Produktivitas & Lainnya': '#64748B',
};
