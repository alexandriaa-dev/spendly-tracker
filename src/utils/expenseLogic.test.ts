import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCategoryBreakdown,
  computeKpiMetrics,
  filterTransactions,
  formatCompactIdr,
  formatDateId,
  formatDuration,
  formatIdr,
  generateTransactionsCsv,
  normalizeCategory,
  normalizeConfidence,
  normalizeExtractedTransactions,
} from './expenseLogic';
import type { ExpenseTransaction } from '../types';

const sampleList: ExpenseTransaction[] = [
  {
    id: '1',
    item: 'Ayam Geprek',
    category: 'Makanan & Minuman',
    amount_idr: 18000,
    date: '2026-12-11',
    confidence: 'Tinggi',
    source: 'Suara',
    createdAt: '2026-12-11T05:00:00Z',
  },
  {
    id: '2',
    item: 'Parkir Motor',
    category: 'Transportasi',
    amount_idr: 2000,
    date: '2026-12-11',
    confidence: 'Tinggi',
    source: 'Suara',
    createdAt: '2026-12-11T05:00:00Z',
  },
  {
    id: '3',
    item: 'Nota Pasar Buram',
    category: 'Belanja Harian',
    amount_idr: 40000,
    date: '2026-12-10',
    confidence: 'Perlu Cek',
    source: 'Struk',
    notes: 'Angka kurang jelas, cek kembali',
    createdAt: '2026-12-10T05:00:00Z',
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

test('computeKpiMetrics accurately computes totals, today spending, top category, and review count', () => {
  const kpi = computeKpiMetrics(sampleList, '2026-12-11');
  assert.equal(kpi.totalAmountIdr, 60000);
  assert.equal(kpi.todayAmountIdr, 20000);
  assert.equal(kpi.transactionCount, 3);
  assert.equal(kpi.averageAmountIdr, 20000);
  assert.equal(kpi.needsReviewCount, 1);
  assert.equal(kpi.topCategory.name, 'Belanja Harian');
  assert.equal(kpi.topCategory.amountIdr, 40000);
  assert.equal(kpi.topCategory.sharePercent, 67);
});

test('computeCategoryBreakdown sorts descending by amount', () => {
  const breakdown = computeCategoryBreakdown(sampleList);
  assert.equal(breakdown.length, 3);
  assert.equal(breakdown[0].category, 'Belanja Harian');
  assert.equal(breakdown[1].category, 'Makanan & Minuman');
  assert.equal(breakdown[2].category, 'Transportasi');
});

test('filterTransactions filters by search, category, source, and review flag', () => {
  const bySearch = filterTransactions(sampleList, {
    search: 'geprek',
    category: 'Semua',
    source: 'Semua',
    onlyNeedsReview: false,
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, '1');

  const byReview = filterTransactions(sampleList, {
    search: '',
    category: 'Semua',
    source: 'Semua',
    onlyNeedsReview: true,
  });
  assert.equal(byReview.length, 1);
  assert.equal(byReview[0].id, '3');

  const bySource = filterTransactions(sampleList, {
    search: '',
    category: 'Semua',
    source: 'Suara',
    onlyNeedsReview: false,
  });
  assert.equal(bySource.length, 2);
});

test('normalizeExtractedTransactions clamps invalid categories, dates, and zero amounts', () => {
  const normalized = normalizeExtractedTransactions(
    [
      {
        item: 'Kopi Susu',
        category: 'kopi & minuman',
        amount_idr: 25000,
        date: 'invalid-date',
        confidence: 'Tinggi',
      },
      {
        item: 'Item Tidak Jelas',
        category: 'Lain',
        amount_idr: 0,
        date: '2026-12-11',
        confidence: 'Tinggi',
      },
    ],
    'Teks',
    '2026-12-11'
  );

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].category, 'Makanan & Minuman');
  assert.equal(normalized[0].date, '2026-12-11');
  assert.equal(normalized[1].category, 'Produktivitas & Lainnya');
  assert.equal(normalized[1].confidence, 'Perlu Cek');
  assert.equal(normalizeCategory('Bensin Motor'), 'Transportasi');
  assert.equal(normalizeConfidence('low'), 'Perlu Cek');
});

test('generateTransactionsCsv escapes commas, quotes, and neutralizes formula prefixes', () => {
  const csv = generateTransactionsCsv([
    {
      id: '9',
      item: '=SUM(A1:A2), "Promo"',
      category: 'Makanan & Minuman',
      amount_idr: 15000,
      date: '2026-12-11',
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'Warung, tunai',
      createdAt: '2026-12-11T00:00:00Z',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFFTanggal,Item Pengeluaran'));
  assert.ok(csv.includes('"\'=SUM(A1:A2), ""Promo"""'));
  assert.ok(csv.includes('"Warung, tunai"'));
});
