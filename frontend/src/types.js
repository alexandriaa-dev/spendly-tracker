const TRANSACTION_TYPES = [
  "Pengeluaran",
  "Pemasukan"
];
const EXPENSE_CATEGORIES = [
  "Makanan & Minuman",
  "Transportasi",
  "Belanja Harian",
  "Tagihan & Utilitas",
  "Hiburan & Gaya Hidup",
  "Produktivitas & Lainnya"
];
const INCOME_CATEGORIES = [
  "Gaji & Freelance",
  "Kiriman & Uang Saku",
  "Penjualan & Bisnis",
  "Lainnya"
];
const ALL_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES
];
const FUNDING_SOURCES = [
  "Tunai",
  "QRIS / E-Wallet",
  "Transfer Bank",
  "Kartu Debit/Kredit"
];
const CONFIDENCE_LEVELS = [
  "Tinggi",
  "Sedang",
  "Perlu Cek"
];
const INPUT_SOURCES = [
  "Suara",
  "Struk",
  "Teks"
];
const CATEGORY_COLORS = {
  "Makanan & Minuman": "#2563EB",
  "Transportasi": "#0EA5E9",
  "Belanja Harian": "#0D9488",
  "Tagihan & Utilitas": "#475569",
  "Hiburan & Gaya Hidup": "#4F46E5",
  "Produktivitas & Lainnya": "#64748B"
};
const FUNDING_SOURCE_COLORS = {
  "Tunai": "#0D9488",
  "QRIS / E-Wallet": "#2563EB",
  "Transfer Bank": "#4F46E5",
  "Kartu Debit/Kredit": "#0284C7"
};
export {
  ALL_CATEGORIES,
  CATEGORY_COLORS,
  CONFIDENCE_LEVELS,
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_SOURCE_COLORS,
  INCOME_CATEGORIES,
  INPUT_SOURCES,
  TRANSACTION_TYPES
};
