import { supabase } from '../lib/supabaseClient';
import type { ExpenseTransaction } from '../types';
import type { TransactionEditPayload } from '../components/EditTransactionModal';
import { createSampleTransactions } from '../utils/sampleData';
import {
  mapDbRowToTransaction,
  mapSupabaseDbError,
  mapTransactionToInsertRow,
  sortTransactionsNewestFirst,
  type SupabaseTransactionRow,
} from '../utils/supabaseMapper';

export async function fetchUserTransactions(userId: string): Promise<ExpenseTransaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }

  const rows = (data ?? []) as SupabaseTransactionRow[];
  return sortTransactionsNewestFirst(rows.map(mapDbRowToTransaction));
}

export async function insertUserTransactions(
  userId: string,
  transactions: Array<Omit<ExpenseTransaction, 'id' | 'createdAt'>>
): Promise<ExpenseTransaction[]> {
  if (transactions.length === 0) return [];

  const payload = transactions.map((tx) => mapTransactionToInsertRow(tx, userId));
  const { data, error } = await supabase
    .from('transactions')
    .insert(payload)
    .select('*');

  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }

  const rows = (data ?? []) as SupabaseTransactionRow[];
  return sortTransactionsNewestFirst(rows.map(mapDbRowToTransaction));
}

export async function updateUserTransaction(
  userId: string,
  id: string,
  updates: TransactionEditPayload,
  currentConfidence: ExpenseTransaction['confidence']
): Promise<ExpenseTransaction> {
  const nextConfidence: ExpenseTransaction['confidence'] =
    updates.markVerified || currentConfidence === 'Perlu Cek'
      ? 'Tinggi'
      : currentConfidence;

  const { data, error } = await supabase
    .from('transactions')
    .update({
      type: updates.type,
      item: updates.item.trim(),
      category: updates.category,
      funding_source: updates.funding_source,
      amount_idr: Math.max(0, Math.round(updates.amount_idr)),
      date: updates.date,
      notes: updates.notes?.trim() ? updates.notes.trim() : null,
      confidence: nextConfidence,
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseDbError(error ?? 'Transaksi gagal diperbarui.'));
  }

  return mapDbRowToTransaction(data as SupabaseTransactionRow);
}

export async function verifyUserTransaction(
  userId: string,
  tx: ExpenseTransaction
): Promise<ExpenseTransaction> {
  const nextNotes = tx.notes
    ? tx.notes.includes('(Terverifikasi)')
      ? tx.notes
      : `${tx.notes} (Terverifikasi)`
    : 'Terverifikasi pengguna';

  const { data, error } = await supabase
    .from('transactions')
    .update({
      confidence: 'Tinggi',
      notes: nextNotes,
    })
    .eq('id', tx.id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseDbError(error ?? 'Status transaksi gagal diperbarui.'));
  }

  return mapDbRowToTransaction(data as SupabaseTransactionRow);
}

export async function deleteUserTransaction(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
}

export async function clearAllUserTransactions(userId: string): Promise<void> {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
}

export async function seedSampleTransactionsForUser(
  userId: string
): Promise<ExpenseTransaction[]> {
  const sampleItems = createSampleTransactions().map(
    ({ id: _id, createdAt: _createdAt, ...rest }) => rest
  );
  return insertUserTransactions(userId, sampleItems);
}
