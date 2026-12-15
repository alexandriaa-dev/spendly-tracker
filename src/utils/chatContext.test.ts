import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeminiMultiTurnContents,
  buildLiveAccountState,
  buildValidHistoryFromMessages,
  deduplicateModelChain,
  sanitizeChatHistory,
  subtractDaysIso,
  type ChatTxInput,
} from './chatContext';

test('subtractDaysIso handles month and year boundaries deterministically', () => {
  assert.equal(subtractDaysIso('2026-12-15', 6), '2026-12-09');
  assert.equal(subtractDaysIso('2026-03-02', 6), '2026-02-24');
  assert.equal(subtractDaysIso('2026-01-03', 6), '2025-12-28');
});

test('buildLiveAccountState reports has_transactions=false when empty', () => {
  const state = buildLiveAccountState([], '2026-12-15');
  assert.equal(state.has_transactions, false);
  assert.equal(state.total_transaction_count, 0);
  assert.equal(state.today_date, '2026-12-15');
  assert.equal(state.all_time.expense_idr, 0);
  assert.equal(state.today.transaction_count, 0);
  assert.equal(state.last_7_days.start_date, '2026-12-09');
  assert.equal(state.last_7_days.end_date, '2026-12-15');
  assert.equal(state.last_7_days.transaction_count, 0);
});

test('buildLiveAccountState computes exact all-time, today, and last 7 days totals', () => {
  const sample: ChatTxInput[] = [
    {
      type: 'Pemasukan',
      item: 'Transfer Kiriman',
      category: 'Kiriman & Uang Saku',
      funding_source: 'Transfer Bank',
      amount_idr: 500000,
      date: '2026-12-15',
    },
    {
      type: 'Pengeluaran',
      item: 'Kopi Susu',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 28000,
      date: '2026-12-15',
    },
    {
      type: 'Pengeluaran',
      item: 'Makan Siang',
      category: 'Makanan & Minuman',
      funding_source: 'Tunai',
      amount_idr: 35000,
      date: '2026-12-10',
    },
    {
      type: 'Pengeluaran',
      item: 'Belanja Bulanan Lama',
      category: 'Belanja Harian',
      funding_source: 'Kartu Debit/Kredit',
      amount_idr: 200000,
      date: '2026-12-01', // outside last 7 days
    },
  ];

  const state = buildLiveAccountState(sample, '2026-12-15');
  assert.equal(state.has_transactions, true);
  assert.equal(state.total_transaction_count, 4);

  // All-time
  assert.equal(state.all_time.income_idr, 500000);
  assert.equal(state.all_time.expense_idr, 263000);
  assert.equal(state.all_time.net_cashflow_idr, 237000);
  assert.equal(state.all_time.income_count, 1);
  assert.equal(state.all_time.expense_count, 3);

  // Today (2026-12-15)
  assert.equal(state.today.income_idr, 500000);
  assert.equal(state.today.expense_idr, 28000);
  assert.equal(state.today.net_cashflow_idr, 472000);
  assert.equal(state.today.transaction_count, 2);

  // Last 7 days (2026-12-09 .. 2026-12-15)
  assert.equal(state.last_7_days.income_idr, 500000);
  assert.equal(state.last_7_days.expense_idr, 63000);
  assert.equal(state.last_7_days.net_cashflow_idr, 437000);
  assert.equal(state.last_7_days.transaction_count, 3);

  // Breakdowns
  assert.equal(state.expense_by_category['Makanan & Minuman'], 63000);
  assert.equal(state.by_funding_source['QRIS / E-Wallet'].expense, 28000);
  assert.equal(state.by_funding_source['Transfer Bank'].income, 500000);
});

test('sanitizeChatHistory trims, validates roles, drops empties, and keeps latest 12 turns', () => {
  const noisy = [
    { role: 'system', content: 'ignored' },
    { role: 'user', content: '   ' },
    ...Array.from({ length: 16 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `Turn ${idx + 1}`,
    })),
  ];

  const cleaned = sanitizeChatHistory(noisy, 12);
  assert.equal(cleaned.length, 12);
  assert.equal(cleaned[0].content, 'Turn 5');
  assert.equal(cleaned[11].content, 'Turn 16');
  assert.equal(cleaned[11].role, 'assistant');
});

test('buildValidHistoryFromMessages strips failed, consecutive, and trailing unpaired user turns', () => {
  const brokenMessages = [
    { role: 'user' as const, content: 'Percobaan pertama gagal', failed: true },
    { role: 'user' as const, content: 'Total pengeluaranku hari ini?' },
    { role: 'assistant' as const, content: 'Total pengeluaranmu Rp 63.000.' },
    { role: 'user' as const, content: 'Kalau QRIS saja?' },
    { role: 'user' as const, content: 'Kalau QRIS saja? (retry unpaired)' },
  ];

  const validHistory = buildValidHistoryFromMessages(brokenMessages, 12);
  assert.deepEqual(validHistory, [
    { role: 'user', content: 'Total pengeluaranku hari ini?' },
    { role: 'assistant', content: 'Total pengeluaranmu Rp 63.000.' },
  ]);

  // Also ensure a single failed/unpaired user turn produces empty history
  assert.deepEqual(
    buildValidHistoryFromMessages([{ role: 'user', content: 'Unanswered turn' }], 12),
    []
  );
});

test('buildGeminiMultiTurnContents maps assistant to model and appends latest user turn', () => {
  const turns = buildGeminiMultiTurnContents(
    [
      { role: 'user', content: 'Total pengeluaranku berapa?' },
      { role: 'assistant', content: 'Total pengeluaranmu Rp 63.000.' },
    ],
    'Kalau yang QRIS saja berapa?'
  );

  assert.equal(turns.length, 3);
  assert.deepEqual(turns[0], { role: 'user', parts: [{ text: 'Total pengeluaranku berapa?' }] });
  assert.deepEqual(turns[1], {
    role: 'model',
    parts: [{ text: 'Total pengeluaranmu Rp 63.000.' }],
  });
  assert.deepEqual(turns[2], { role: 'user', parts: [{ text: 'Kalau yang QRIS saja berapa?' }] });
});

test('deduplicateModelChain preserves order and removes duplicates/blanks', () => {
  assert.deepEqual(
    deduplicateModelChain(['gemini-3.0-flash', 'gemini-4-hydrogen', 'gemini-2.5-flash', 'gemini-3.0-flash', '']),
    ['gemini-3.0-flash', 'gemini-4-hydrogen', 'gemini-2.5-flash']
  );
});
