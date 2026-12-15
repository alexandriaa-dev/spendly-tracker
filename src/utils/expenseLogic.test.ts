import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDetailedFinancialObservations,
  computeCategoryBreakdown,
  computeDailySpending,
  computeFundingSourceBreakdown,
  computeKpiMetrics,
  computeSourceBreakdown,
  computeWeeklySummary,
  filterTransactions,
  formatCompactIdr,
  formatDateId,
  formatDuration,
  formatIdr,
  formatRealtimeClockId,
  generateTransactionsCsv,
  getDynamicIndonesianGreeting,
  getGreetingPeriod,
  getIndonesianGreeting,
  getIndonesianTimeZoneAbbr,
  getRealtimeGreetingState,
  migrateStoredTransactions,
  normalizeCategory,
  normalizeConfidence,
  normalizeExtractedTransactions,
  normalizeFundingSource,
  normalizeIsoDate,
  resolveUserDisplayName,
} from './expenseLogic';
import type { ExpenseTransaction } from '../types';

const sampleList: ExpenseTransaction[] = [
  {
    id: '1',
    type: 'Pengeluaran',
    item: 'Ayam Geprek',
    category: 'Makanan & Minuman',
    funding_source: 'QRIS / E-Wallet',
    amount_idr: 18000,
    date: '2026-12-14',
    confidence: 'Tinggi',
    source: 'Suara',
    createdAt: '2026-12-14T05:00:00Z',
  },
  {
    id: '2',
    type: 'Pengeluaran',
    item: 'Parkir Motor',
    category: 'Transportasi',
    funding_source: 'Tunai',
    amount_idr: 2000,
    date: '2026-12-14',
    confidence: 'Tinggi',
    source: 'Suara',
    createdAt: '2026-12-14T05:00:00Z',
  },
  {
    id: '3',
    type: 'Pengeluaran',
    item: 'Nota Pasar Buram',
    category: 'Belanja Harian',
    funding_source: 'Tunai',
    amount_idr: 40000,
    date: '2026-12-12',
    confidence: 'Perlu Cek',
    source: 'Struk',
    notes: 'Angka kurang jelas, cek kembali',
    createdAt: '2026-12-12T05:00:00Z',
  },
  {
    id: '4',
    type: 'Pemasukan',
    item: 'Kiriman Mingguan',
    category: 'Kiriman & Uang Saku',
    funding_source: 'Transfer Bank',
    amount_idr: 500000,
    date: '2026-12-11',
    confidence: 'Tinggi',
    source: 'Teks',
    createdAt: '2026-12-11T05:00:00Z',
  },
  {
    id: '5',
    type: 'Pengeluaran',
    item: 'Belanja Bulan Lalu',
    category: 'Belanja Harian',
    funding_source: 'Kartu Debit/Kredit',
    amount_idr: 100000,
    date: '2026-11-20',
    confidence: 'Tinggi',
    source: 'Struk',
    createdAt: '2026-11-20T05:00:00Z',
  },
];

test('formatIdr and formatCompactIdr format Rupiah cleanly', () => {
  assert.equal(formatIdr(0), 'Rp 0');
  assert.equal(formatIdr(18000), 'Rp 18.000');
  assert.equal(formatIdr(1250000), 'Rp 1.250.000');
  assert.equal(formatCompactIdr(18000), 'Rp 18 rb');
  assert.equal(formatCompactIdr(1500000), 'Rp 1,5 jt');
});

test('formatDateId and formatDuration return expected Indonesian formats', () => {
  assert.equal(formatDateId('2026-05-15'), '15 Mei 2026');
  assert.equal(formatDateId('2026-12-01'), '1 Des 2026');
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
});

test('computeKpiMetrics computes income, expense, net cashflow, and review count accurately', () => {
  const kpi = computeKpiMetrics(sampleList, '2026-12-14');
  assert.equal(kpi.totalIncomeIdr, 500000);
  assert.equal(kpi.totalExpenseIdr, 160000);
  assert.equal(kpi.netCashflowIdr, 340000);
  assert.equal(kpi.todayAmountIdr, 20000);
  assert.equal(kpi.transactionCount, 5);
  assert.equal(kpi.incomeCount, 1);
  assert.equal(kpi.expenseCount, 4);
  assert.equal(kpi.needsReviewCount, 1);
  assert.equal(kpi.topCategory.name, 'Belanja Harian');
  assert.equal(kpi.topCategory.amountIdr, 140000);
});

test('computeWeeklySummary filters strictly to the last 7 days including today', () => {
  const weekly = computeWeeklySummary(sampleList, '2026-12-14');
  assert.equal(weekly.startDateIso, '2026-12-08');
  assert.equal(weekly.endDateIso, '2026-12-14');
  assert.equal(weekly.incomeIdr, 500000);
  assert.equal(weekly.expenseIdr, 60000); // Excludes 2026-11-20 item
  assert.equal(weekly.netCashflowIdr, 440000);
  assert.equal(weekly.transactionCount, 4);
  assert.equal(weekly.topExpenseCategory.name, 'Belanja Harian');
  assert.equal(weekly.topFundingSource.name, 'Tunai');
});

test('computeFundingSourceBreakdown and computeCategoryBreakdown aggregate accurately', () => {
  const funding = computeFundingSourceBreakdown(sampleList);
  const tunai = funding.find((f) => f.fundingSource === 'Tunai');
  const qris = funding.find((f) => f.fundingSource === 'QRIS / E-Wallet');
  assert.equal(tunai?.count, 2);
  assert.equal(tunai?.expenseAmountIdr, 42000);
  assert.equal(qris?.count, 1);
  assert.equal(qris?.expenseAmountIdr, 18000);

  const breakdown = computeCategoryBreakdown(sampleList);
  assert.equal(breakdown.length, 3); // Excludes income categories
  assert.equal(breakdown[0].category, 'Belanja Harian');
});

test('filterTransactions filters by search, type, category, source, fundingSource, and review flag', () => {
  const byType = filterTransactions(sampleList, {
    search: '',
    type: 'Pemasukan',
    category: 'Semua',
    source: 'Semua',
    fundingSource: 'Semua',
    onlyNeedsReview: false,
  });
  assert.equal(byType.length, 1);
  assert.equal(byType[0].id, '4');

  const byFunding = filterTransactions(sampleList, {
    search: '',
    type: 'Semua',
    category: 'Semua',
    source: 'Semua',
    fundingSource: 'QRIS / E-Wallet',
    onlyNeedsReview: false,
  });
  assert.equal(byFunding.length, 1);
  assert.equal(byFunding[0].id, '1');

  const byReview = filterTransactions(sampleList, {
    search: '',
    type: 'Semua',
    category: 'Semua',
    source: 'Semua',
    fundingSource: 'Semua',
    onlyNeedsReview: true,
  });
  assert.equal(byReview.length, 1);
  assert.equal(byReview[0].id, '3');
});

test('normalizeExtractedTransactions & migrateStoredTransactions support mixed types and legacy defaults', () => {
  const normalized = normalizeExtractedTransactions(
    [
      {
        type: 'Pemasukan',
        item: 'Kiriman Orang Tua',
        category: 'uang saku',
        funding_source: 'Transfer BCA',
        amount_idr: 500000,
        date: '2026-12-14',
        confidence: 'Tinggi',
      },
      {
        type: 'Pengeluaran',
        item: 'Kopi Susu',
        category: 'kopi & minuman',
        funding_source: 'GoPay',
        amount_idr: 25000,
        date: 'invalid-date',
        confidence: 'Tinggi',
      },
      {
        item: 'Item Tidak Jelas',
        category: 'Lain',
        amount_idr: 0,
        date: '2026-12-14',
        confidence: 'Tinggi',
      },
    ],
    'Teks',
    '2026-12-14'
  );

  assert.equal(normalized.length, 3);
  assert.equal(normalized[0].type, 'Pemasukan');
  assert.equal(normalized[0].category, 'Kiriman & Uang Saku');
  assert.equal(normalized[0].funding_source, 'Transfer Bank');
  assert.equal(normalized[1].type, 'Pengeluaran');
  assert.equal(normalized[1].category, 'Makanan & Minuman');
  assert.equal(normalized[1].funding_source, 'QRIS / E-Wallet');
  assert.equal(normalized[1].date, '2026-12-14');
  assert.equal(normalized[2].confidence, 'Perlu Cek');
  assert.equal(normalized[2].funding_source, 'Tunai');

  // Legacy localStorage entries missing type and funding_source
  const migrated = migrateStoredTransactions([
    { id: 'legacy_1', item: 'Mie Ayam', category: 'Makanan & Minuman', amount_idr: 15000, date: '2026-12-14', confidence: 'Tinggi', source: 'Suara' },
  ]);
  assert.equal(migrated[0].type, 'Pengeluaran');
  assert.equal(migrated[0].funding_source, 'Tunai');
  assert.equal(normalizeCategory('Bensin Motor', 'Pengeluaran'), 'Transportasi');
  assert.equal(normalizeFundingSource('ShopeePay'), 'QRIS / E-Wallet');
  assert.equal(normalizeConfidence('low'), 'Perlu Cek');
});

test('generateTransactionsCsv includes Tipe and Sumber Dana and neutralizes formulas', () => {
  const csv = generateTransactionsCsv([
    {
      id: '9',
      type: 'Pengeluaran',
      item: '=SUM(A1:A2), "Promo"',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 15000,
      date: '2026-12-14',
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'Warung, tunai',
      createdAt: '2026-12-14T00:00:00Z',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFFTanggal,Tipe,Item Transaksi,Kategori,Sumber Dana'));
  assert.ok(csv.includes('QRIS / E-Wallet'));
  assert.ok(csv.includes('"\'=SUM(A1:A2), ""Promo"""'));
});

test('computeDailySpending, computeSourceBreakdown, greeting, and observations work cleanly', () => {
  const daily = computeDailySpending(sampleList);
  assert.equal(daily.length, 4);
  const dec14 = daily.find((d) => d.date === '2026-12-14');
  const dec11 = daily.find((d) => d.date === '2026-12-11');
  assert.equal(dec14?.amountIdr, 20000);
  assert.equal(dec11?.incomeIdr, 500000);

  const sources = computeSourceBreakdown(sampleList);
  assert.equal(sources.length, 3);
  assert.equal(getIndonesianGreeting(8), 'Selamat Pagi');
  assert.equal(getIndonesianGreeting(13), 'Selamat Siang');
  assert.equal(getIndonesianGreeting(16), 'Selamat Sore');
  assert.equal(getIndonesianGreeting(21), 'Selamat Malam');

  const observations = buildDetailedFinancialObservations(sampleList);
  assert.ok(observations.length >= 3);
});

test('normalizeIsoDate and has_explicit_date strictly default to today when no explicit date exists', () => {
  assert.equal(normalizeIsoDate('2026-02-30', '2026-12-14'), '2026-12-14');
  assert.equal(normalizeIsoDate('2026-13-01', '2026-12-14'), '2026-12-14');
  assert.equal(normalizeIsoDate('2026-12-10', '2026-12-14'), '2026-12-10');

  const extracted = normalizeExtractedTransactions(
    [
      {
        type: 'Pengeluaran',
        item: 'Bakso Urat',
        category: 'Makanan & Minuman',
        funding_source: 'Tunai',
        amount_idr: 15000,
        date: '2025-01-01',
        has_explicit_date: false,
        confidence: 'Tinggi',
      },
      {
        type: 'Pengeluaran',
        item: 'Isi Bensin Kemarin',
        category: 'Transportasi',
        funding_source: 'QRIS / E-Wallet',
        amount_idr: 35000,
        date: '2026-12-13',
        has_explicit_date: true,
        confidence: 'Tinggi',
      },
    ],
    'Teks',
    '2026-12-14'
  );

  assert.equal(extracted[0].date, '2026-12-14');
  assert.equal(extracted[1].date, '2026-12-13');
});

test('resolveUserDisplayName and getDynamicIndonesianGreeting personalize and vary by time and seed', () => {
  assert.equal(resolveUserDisplayName('Diva Pratama', 'diva@mail.com'), 'Diva Pratama');
  assert.equal(resolveUserDisplayName('   ', 'budi.santoso@mail.id'), 'Budi');
  assert.equal(resolveUserDisplayName(undefined, undefined), 'Pengguna');

  const morningA = getDynamicIndonesianGreeting('Diva', 8, 0.05);
  const morningB = getDynamicIndonesianGreeting('Diva', 8, 0.95);
  const midday = getDynamicIndonesianGreeting('Diva', 12, 0.1);
  const afternoon = getDynamicIndonesianGreeting('Diva', 16, 0.1);
  const nightA = getDynamicIndonesianGreeting('Diva', 21, 0.05);
  const nightB = getDynamicIndonesianGreeting('Diva', 21, 0.65);

  assert.ok(morningA.includes('Diva'));
  assert.ok(morningB.includes('Diva'));
  assert.notEqual(morningA, morningB);
  assert.ok(midday.includes('Diva'));
  assert.ok(afternoon.includes('Diva'));
  assert.ok(nightA.includes('Diva'));
  assert.notEqual(nightA, nightB);
});

test('realtime greeting period, timezone abbreviation, and clock state stay accurate across boundaries', () => {
  assert.equal(getGreetingPeriod(3), 'malam');
  assert.equal(getGreetingPeriod(4), 'pagi');
  assert.equal(getGreetingPeriod(10), 'pagi');
  assert.equal(getGreetingPeriod(11), 'siang');
  assert.equal(getGreetingPeriod(14), 'siang');
  assert.equal(getGreetingPeriod(15), 'sore');
  assert.equal(getGreetingPeriod(17), 'sore');
  assert.equal(getGreetingPeriod(18), 'malam');
  assert.equal(getGreetingPeriod(23), 'malam');

  assert.equal(getIndonesianTimeZoneAbbr('Asia/Jakarta'), 'WIB');
  assert.equal(getIndonesianTimeZoneAbbr('Asia/Makassar'), 'WITA');
  assert.equal(getIndonesianTimeZoneAbbr('Asia/Jayapura'), 'WIT');
  assert.equal(getIndonesianTimeZoneAbbr('UTC'), null);

  const sampleEvening = new Date(2026, 11, 14, 18, 5, 0);
  assert.equal(formatRealtimeClockId(sampleEvening, 'Asia/Jakarta'), '18:05 WIB');
  assert.equal(formatRealtimeClockId(sampleEvening, 'UTC'), '18:05');

  const snapshot = getRealtimeGreetingState(sampleEvening, 'Asia/Jakarta');
  assert.equal(snapshot.dateIso, '2026-12-14');
  assert.equal(snapshot.dateLabel, '14 Des 2026');
  assert.equal(snapshot.timeLabel, '18:05 WIB');
  assert.equal(snapshot.hour, 18);
  assert.equal(snapshot.minute, 5);
  assert.equal(snapshot.period, 'malam');
});

test('normalizeExtractedTransactions respects user custom defaultFundingSource when unspecified', () => {
  const normalized = normalizeExtractedTransactions(
    [
      {
        type: 'Pengeluaran',
        item: 'Es Teh Manis',
        category: 'Makanan & Minuman',
        amount_idr: 5000,
        date: '2026-12-14',
        confidence: 'Tinggi',
      },
      {
        type: 'Pengeluaran',
        item: 'Transfer Kos',
        category: 'Tagihan & Utilitas',
        funding_source: 'Transfer Bank',
        amount_idr: 750000,
        date: '2026-12-14',
        confidence: 'Tinggi',
      },
    ],
    'Teks',
    '2026-12-14',
    'QRIS / E-Wallet'
  );

  assert.equal(normalized[0].funding_source, 'QRIS / E-Wallet');
  assert.equal(normalized[1].funding_source, 'Transfer Bank');
  assert.equal(normalizeFundingSource('', 'Transfer Bank'), 'Transfer Bank');
});
