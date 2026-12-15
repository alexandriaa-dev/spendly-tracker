import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUserInitials,
  mapDbRowToTransaction,
  mapSupabaseAuthError,
  mapSupabaseDbError,
  mapTransactionToInsertRow,
  sanitizeSupabaseUrl,
  sortTransactionsNewestFirst,
  type SupabaseTransactionRow,
} from './supabaseMapper';

test('sanitizeSupabaseUrl strips /rest/v1 and trailing slashes', () => {
  assert.equal(
    sanitizeSupabaseUrl('https://example.supabase.co/rest/v1/', 'https://fallback.co'),
    'https://example.supabase.co'
  );
  assert.equal(
    sanitizeSupabaseUrl('https://example.supabase.co///', 'https://fallback.co'),
    'https://example.supabase.co'
  );
  assert.equal(
    sanitizeSupabaseUrl('', 'https://eiatedzladltguqkrrot.supabase.co'),
    'https://eiatedzladltguqkrrot.supabase.co'
  );
});

test('mapDbRowToTransaction and mapTransactionToInsertRow preserve exact schema fields', () => {
  const row: SupabaseTransactionRow = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    user_id: 'user-123',
    item: 'Ayam Geprek Sambal Matah',
    type: 'Pengeluaran',
    category: 'Makanan & Minuman',
    funding_source: 'QRIS / E-Wallet',
    amount_idr: '18000',
    date: '2026-12-14',
    input_source: 'Suara',
    confidence: 'Tinggi',
    notes: 'Warung kampus',
    created_at: '2026-12-14T10:00:00Z',
  };

  const mapped = mapDbRowToTransaction(row);
  assert.equal(mapped.id, row.id);
  assert.equal(mapped.type, 'Pengeluaran');
  assert.equal(mapped.amount_idr, 18000);
  assert.equal(mapped.source, 'Suara');
  assert.equal(mapped.funding_source, 'QRIS / E-Wallet');
  assert.equal(mapped.createdAt, '2026-12-14T10:00:00Z');

  const insertPayload = mapTransactionToInsertRow(
    {
      item: mapped.item,
      type: mapped.type,
      category: mapped.category,
      funding_source: mapped.funding_source,
      amount_idr: mapped.amount_idr,
      date: mapped.date,
      source: mapped.source,
      confidence: mapped.confidence,
      notes: mapped.notes,
    },
    'user-123'
  );

  assert.equal(insertPayload.user_id, 'user-123');
  assert.equal(insertPayload.input_source, 'Suara');
  assert.equal(insertPayload.amount_idr, 18000);
  assert.equal(insertPayload.notes, 'Warung kampus');
});

test('sortTransactionsNewestFirst orders by date desc then createdAt desc', () => {
  const sorted = sortTransactionsNewestFirst([
    {
      id: '1',
      type: 'Pengeluaran',
      item: 'Older',
      category: 'Transportasi',
      funding_source: 'Tunai',
      amount_idr: 5000,
      date: '2026-12-10',
      source: 'Teks',
      confidence: 'Tinggi',
      createdAt: '2026-12-10T08:00:00Z',
    },
    {
      id: '2',
      type: 'Pengeluaran',
      item: 'Newer same day 1',
      category: 'Transportasi',
      funding_source: 'Tunai',
      amount_idr: 5000,
      date: '2026-12-14',
      source: 'Teks',
      confidence: 'Tinggi',
      createdAt: '2026-12-14T08:00:00Z',
    },
    {
      id: '3',
      type: 'Pemasukan',
      item: 'Newer same day 2',
      category: 'Kiriman & Uang Saku',
      funding_source: 'Transfer Bank',
      amount_idr: 500000,
      date: '2026-12-14',
      source: 'Teks',
      confidence: 'Tinggi',
      createdAt: '2026-12-14T11:00:00Z',
    },
  ]);

  assert.deepEqual(
    sorted.map((tx) => tx.id),
    ['3', '2', '1']
  );
});

test('mapSupabaseAuthError and mapSupabaseDbError return clear Indonesian messages', () => {
  assert.match(mapSupabaseAuthError({ message: 'Invalid login credentials' }), /Email atau kata sandi salah/);
  assert.match(mapSupabaseAuthError({ message: 'User already registered' }), /sudah terdaftar/);
  assert.match(mapSupabaseAuthError({ message: 'Password should be at least 6 characters' }), /minimal 6 karakter/);
  assert.match(
    mapSupabaseAuthError({ message: 'New password should be different from the old password' }),
    /berbeda dari kata sandi sebelumnya/
  );
  assert.match(mapSupabaseDbError({ message: 'new row violates row-level security policy' }), /keamanan akun/);
  assert.match(mapSupabaseDbError({ message: 'permission denied for table transactions' }), /GRANT SELECT/);
  assert.equal(getUserInitials('user@gmail.com'), 'US');
  assert.equal(getUserInitials('budi.santoso@mail.id'), 'BS');
  assert.equal(getUserInitials('Diva Pratama'), 'DP');
});
