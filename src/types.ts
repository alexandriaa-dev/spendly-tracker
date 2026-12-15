export type TransactionType = 'Pengeluaran' | 'Pemasukan';

export type ExpenseCategory =
  | 'Makanan & Minuman'
  | 'Transportasi'
  | 'Belanja Harian'
  | 'Tagihan & Utilitas'
  | 'Hiburan & Gaya Hidup'
  | 'Produktivitas & Lainnya';

export type IncomeCategory =
  | 'Gaji & Freelance'
  | 'Kiriman & Uang Saku'
  | 'Penjualan & Bisnis'
  | 'Lainnya';

export type TransactionCategory = ExpenseCategory | IncomeCategory;

export type FundingSource =
  | 'Tunai'
  | 'QRIS / E-Wallet'
  | 'Transfer Bank'
  | 'Kartu Debit/Kredit';

export type ConfidenceLevel = 'Tinggi' | 'Sedang' | 'Perlu Cek';

export type InputSource = 'Suara' | 'Struk' | 'Teks';

export interface ExpenseTransaction {
  id: string;
  type: TransactionType;
  item: string;
  category: TransactionCategory;
  funding_source: FundingSource;
  amount_idr: number;
  date: string; // YYYY-MM-DD
  confidence: ConfidenceLevel;
  source: InputSource;
  notes?: string;
  createdAt: string; // ISO timestamp
}

export interface RawExtractedTransaction {
  type?: string;
  item: string;
  category: string;
  funding_source?: string;
  amount_idr: number;
  date?: string;
  has_explicit_date?: boolean;
  confidence?: string;
  notes?: string | null;
}

export interface AnalyzeApiResponse {
  transactions: RawExtractedTransaction[];
  summary_insight: string;
  source: InputSource;
}

export interface KpiMetrics {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netCashflowIdr: number;
  totalAmountIdr: number; // Alias for totalExpenseIdr for clean compatibility
  todayAmountIdr: number;
  transactionCount: number;
  incomeCount: number;
  expenseCount: number;
  averageAmountIdr: number;
  topCategory: {
    name: ExpenseCategory | null;
    amountIdr: number;
    sharePercent: number;
  };
  needsReviewCount: number;
}

export interface WeeklySummaryMetrics {
  startDateIso: string;
  endDateIso: string;
  incomeIdr: number;
  expenseIdr: number;
  netCashflowIdr: number;
  transactionCount: number;
  topExpenseCategory: {
    name: ExpenseCategory | null;
    amountIdr: number;
    sharePercent: number;
  };
  topFundingSource: {
    name: FundingSource | null;
    count: number;
    sharePercent: number;
  };
  summaryText: string;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amountIdr: number;
  count: number;
  sharePercent: number;
  color: string;
}

export interface FundingSourceBreakdownItem {
  fundingSource: FundingSource;
  amountIdr: number;
  expenseAmountIdr: number;
  incomeAmountIdr: number;
  count: number;
  sharePercent: number;
  expenseSharePercent: number;
  color: string;
}

export interface TransactionFilters {
  search: string;
  type: TransactionType | 'Semua';
  category: TransactionCategory | 'Semua';
  source: InputSource | 'Semua';
  fundingSource: FundingSource | 'Semua';
  onlyNeedsReview: boolean;
}

export interface AnalyticsChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  failed?: boolean;
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type PageRoute = 'beranda' | 'catat' | 'riwayat' | 'analitik' | 'akun';

export type ThemeMode = 'light' | 'dark';

export type Language = 'id' | 'en';

export interface AppPreferences {
  defaultFundingSource: FundingSource;
  confirmBeforeDelete: boolean;
  showWeeklySummary: boolean;
}

export interface DailySpendingPoint {
  date: string;
  label: string;
  amountIdr: number;
  incomeIdr: number;
  count: number;
}

export interface SourceBreakdownItem {
  source: InputSource;
  amountIdr: number;
  count: number;
  sharePercent: number;
  amountSharePercent: number;
}

export const TRANSACTION_TYPES: readonly TransactionType[] = [
  'Pengeluaran',
  'Pemasukan',
] as const;

export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  'Makanan & Minuman',
  'Transportasi',
  'Belanja Harian',
  'Tagihan & Utilitas',
  'Hiburan & Gaya Hidup',
  'Produktivitas & Lainnya',
] as const;

export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
  'Gaji & Freelance',
  'Kiriman & Uang Saku',
  'Penjualan & Bisnis',
  'Lainnya',
] as const;

export const ALL_CATEGORIES: readonly TransactionCategory[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
] as const;

export const FUNDING_SOURCES: readonly FundingSource[] = [
  'Tunai',
  'QRIS / E-Wallet',
  'Transfer Bank',
  'Kartu Debit/Kredit',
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
  'Makanan & Minuman': '#2563EB',
  'Transportasi': '#0EA5E9',
  'Belanja Harian': '#0D9488',
  'Tagihan & Utilitas': '#475569',
  'Hiburan & Gaya Hidup': '#4F46E5',
  'Produktivitas & Lainnya': '#64748B',
};

export const FUNDING_SOURCE_COLORS: Record<FundingSource, string> = {
  'Tunai': '#0D9488',
  'QRIS / E-Wallet': '#2563EB',
  'Transfer Bank': '#4F46E5',
  'Kartu Debit/Kredit': '#0284C7',
};
