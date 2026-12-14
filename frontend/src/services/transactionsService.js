import { supabase } from "../lib/supabaseClient";
import { createSampleTransactions } from "../utils/sampleData";
import {
  mapDbRowToTransaction,
  mapSupabaseDbError,
  mapTransactionToInsertRow,
  sortTransactionsNewestFirst
} from "../utils/supabaseMapper";
async function fetchUserTransactions(userId) {
  const { data, error } = await supabase.from("transactions").select("*").eq("user_id", userId).order("date", { ascending: false }).order("created_at", { ascending: false });
  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
  const rows = data ?? [];
  return sortTransactionsNewestFirst(rows.map(mapDbRowToTransaction));
}
async function insertUserTransactions(userId, transactions) {
  if (transactions.length === 0) return [];
  const payload = transactions.map((tx) => mapTransactionToInsertRow(tx, userId));
  const { data, error } = await supabase.from("transactions").insert(payload).select("*");
  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
  const rows = data ?? [];
  return sortTransactionsNewestFirst(rows.map(mapDbRowToTransaction));
}
async function updateUserTransaction(userId, id, updates, currentConfidence) {
  const nextConfidence = updates.markVerified || currentConfidence === "Perlu Cek" ? "Tinggi" : currentConfidence;
  const { data, error } = await supabase.from("transactions").update({
    type: updates.type,
    item: updates.item.trim(),
    category: updates.category,
    funding_source: updates.funding_source,
    amount_idr: Math.max(0, Math.round(updates.amount_idr)),
    date: updates.date,
    notes: updates.notes?.trim() ? updates.notes.trim() : null,
    confidence: nextConfidence
  }).eq("id", id).eq("user_id", userId).select("*").single();
  if (error || !data) {
    throw new Error(mapSupabaseDbError(error ?? "Transaksi gagal diperbarui."));
  }
  return mapDbRowToTransaction(data);
}
async function verifyUserTransaction(userId, tx) {
  const nextNotes = tx.notes ? tx.notes.includes("(Terverifikasi)") ? tx.notes : `${tx.notes} (Terverifikasi)` : "Terverifikasi pengguna";
  const { data, error } = await supabase.from("transactions").update({
    confidence: "Tinggi",
    notes: nextNotes
  }).eq("id", tx.id).eq("user_id", userId).select("*").single();
  if (error || !data) {
    throw new Error(mapSupabaseDbError(error ?? "Status transaksi gagal diperbarui."));
  }
  return mapDbRowToTransaction(data);
}
async function deleteUserTransaction(userId, id) {
  const { error } = await supabase.from("transactions").delete().eq("id", id).eq("user_id", userId);
  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
}
async function clearAllUserTransactions(userId) {
  const { error } = await supabase.from("transactions").delete().eq("user_id", userId);
  if (error) {
    throw new Error(mapSupabaseDbError(error));
  }
}
async function seedSampleTransactionsForUser(userId) {
  const sampleItems = createSampleTransactions().map(
    ({ id: _id, createdAt: _createdAt, ...rest }) => rest
  );
  return insertUserTransactions(userId, sampleItems);
}
export {
  clearAllUserTransactions,
  deleteUserTransaction,
  fetchUserTransactions,
  insertUserTransactions,
  seedSampleTransactionsForUser,
  updateUserTransaction,
  verifyUserTransaction
};
