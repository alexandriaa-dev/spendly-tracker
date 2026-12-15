import type { ExpenseTransaction, Language, PageRoute } from '../types';
import { getTodayIsoDate, offsetIsoDate } from './expenseLogic';

export type TourStepId =
  | 'dashboardSummary'
  | 'navRecord'
  | 'recordTabs'
  | 'historyEdit'
  | 'askSpendly'
  | 'navProfile';

export interface TourStepDefinition {
  id: TourStepId;
  page: PageRoute;
  targetSelector: string;
  mobileTargetSelector?: string;
}

export const TOUR_STEPS: readonly TourStepDefinition[] = [
  {
    id: 'dashboardSummary',
    page: 'beranda',
    targetSelector: '[data-tour="dashboard-summary"]',
  },
  {
    id: 'navRecord',
    page: 'beranda',
    targetSelector: '[data-tour="nav-record"]',
    mobileTargetSelector: '[data-tour="nav-record-mobile"]',
  },
  {
    id: 'recordTabs',
    page: 'catat',
    targetSelector: '[data-tour="record-tabs"]',
  },
  {
    id: 'historyEdit',
    page: 'riwayat',
    targetSelector: '[data-tour="history-edit"]',
  },
  {
    id: 'askSpendly',
    page: 'analitik',
    targetSelector: '[data-tour="ask-spendly"]',
  },
  {
    id: 'navProfile',
    page: 'analitik',
    targetSelector: '[data-tour="nav-profile"]',
    mobileTargetSelector: '[data-tour="nav-profile-mobile"]',
  },
] as const;

/**
 * Generates temporary in-memory preview transactions exclusively for Interactive Guide Mode.
 * CRITICAL: These objects are NEVER persisted to Supabase or localStorage.
 */
export function createTourDummyTransactions(
  language: Language,
  todayIso: string = getTodayIsoDate()
): ExpenseTransaction[] {
  const isEn = language === 'en';
  const parsedBase = new Date(`${todayIso}T00:00:00`);
  const baseDate = Number.isNaN(parsedBase.getTime()) ? new Date() : parsedBase;
  const d0 = getTodayIsoDate(baseDate);
  const d1 = offsetIsoDate(1, baseDate);
  const d2 = offsetIsoDate(2, baseDate);
  const d3 = offsetIsoDate(3, baseDate);
  const d4 = offsetIsoDate(4, baseDate);
  const d5 = offsetIsoDate(5, baseDate);

  return [
    {
      id: 'tour-tx-1',
      type: 'Pemasukan',
      item: isEn ? 'Monthly Allowance & Freelance' : 'Kiriman & Proyek Freelance',
      category: 'Kiriman & Uang Saku',
      funding_source: 'Transfer Bank',
      amount_idr: 1500000,
      date: d5,
      confidence: 'Tinggi',
      source: 'Teks',
      notes: isEn ? 'Incoming BCA transfer' : 'Transfer masuk BCA',
      createdAt: `${d5}T09:10:00.000Z`,
    },
    {
      id: 'tour-tx-2',
      type: 'Pengeluaran',
      item: isEn ? 'Iced Palm Sugar Latte' : 'Kopi Susu Gula Aren',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 28000,
      date: d0,
      confidence: 'Tinggi',
      source: 'Suara',
      createdAt: `${d0}T08:30:00.000Z`,
    },
    {
      id: 'tour-tx-3',
      type: 'Pengeluaran',
      item: isEn ? 'Lunch Rice Bowl & Iced Tea' : 'Ayam Geprek & Es Teh',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 32000,
      date: d0,
      confidence: 'Tinggi',
      source: 'Struk',
      createdAt: `${d0}T12:15:00.000Z`,
    },
    {
      id: 'tour-tx-4',
      type: 'Pengeluaran',
      item: isEn ? 'Faded Mini-Market Receipt' : 'Struk Belanja Minimarket Pudar',
      category: 'Belanja Harian',
      funding_source: 'Tunai',
      amount_idr: 54000,
      date: d1,
      confidence: 'Perlu Cek',
      source: 'Struk',
      notes: isEn
        ? 'Receipt total was slightly faint — click Edit to verify'
        : 'Angka struk agak pudar — klik Edit untuk memastikan nominal',
      createdAt: `${d1}T18:20:00.000Z`,
    },
    {
      id: 'tour-tx-5',
      type: 'Pengeluaran',
      item: isEn ? 'Motorcycle Fuel & Parking' : 'Bensin Pertalite & Parkir',
      category: 'Transportasi',
      funding_source: 'Tunai',
      amount_idr: 37000,
      date: d2,
      confidence: 'Tinggi',
      source: 'Suara',
      createdAt: `${d2}T17:05:00.000Z`,
    },
    {
      id: 'tour-tx-6',
      type: 'Pengeluaran',
      item: isEn ? 'Electricity Token' : 'Token Listrik Prabayar',
      category: 'Tagihan & Utilitas',
      funding_source: 'Transfer Bank',
      amount_idr: 100000,
      date: d3,
      confidence: 'Tinggi',
      source: 'Struk',
      notes: isEn ? 'Paid via m-banking screenshot' : 'Screenshot bukti bayar m-banking',
      createdAt: `${d3}T14:40:00.000Z`,
    },
    {
      id: 'tour-tx-7',
      type: 'Pengeluaran',
      item: isEn ? 'Weekend Cinema Tickets' : 'Tiket Bioskop Akhir Pekan',
      category: 'Hiburan & Gaya Hidup',
      funding_source: 'Kartu Debit/Kredit',
      amount_idr: 90000,
      date: d4,
      confidence: 'Tinggi',
      source: 'Teks',
      createdAt: `${d4}T19:30:00.000Z`,
    },
    {
      id: 'tour-tx-8',
      type: 'Pemasukan',
      item: isEn ? 'Design Side Gig Payment' : 'Pembayaran Desain Freelance',
      category: 'Gaji & Freelance',
      funding_source: 'Transfer Bank',
      amount_idr: 450000,
      date: d2,
      confidence: 'Tinggi',
      source: 'Teks',
      createdAt: `${d2}T11:00:00.000Z`,
    },
  ];
}

export function getTourHighlightSummary(language: Language): string {
  if (language === 'en') {
    return 'Preview summary: Cashflow is healthy this week with Rp 1.950.000 in income and Rp 341.000 in expenses. One receipt item is flagged Needs Review so you can practice inline editing.';
  }
  return 'Ringkasan simulasi: Arus kas minggu ini positif dengan pemasukan Rp 1.950.000 dan pengeluaran Rp 341.000. Ada satu item struk berstatus Perlu Cek yang bisa langsung diperiksa lewat tombol Edit.';
}
