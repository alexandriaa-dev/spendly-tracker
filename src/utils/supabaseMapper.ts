import type { ExpenseTransaction } from '../types';
import {
  getTodayIsoDate,
  normalizeCategory,
  normalizeConfidence,
  normalizeFundingSource,
  normalizeInputSource,
  normalizeTransactionType,
} from './expenseLogic';

export interface SupabaseTransactionRow {
  id: string;
  user_id: string;
  item: string;
  type: string;
  category: string;
  funding_source: string;
  amount_idr: number | string;
  date: string;
  input_source: string;
  confidence: string;
  notes: string | null;
  created_at: string;
}

export interface SupabaseTransactionInsert {
  user_id: string;
  item: string;
  type: ExpenseTransaction['type'];
  category: ExpenseTransaction['category'];
  funding_source: ExpenseTransaction['funding_source'];
  amount_idr: number;
  date: string;
  input_source: ExpenseTransaction['source'];
  confidence: ExpenseTransaction['confidence'];
  notes: string | null;
}

export function sanitizeSupabaseUrl(rawUrl: string | undefined, fallbackUrl: string): string {
  const candidate = (rawUrl || '').trim() || fallbackUrl;
  return candidate
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function mapDbRowToTransaction(row: SupabaseTransactionRow): ExpenseTransaction {
  const type = normalizeTransactionType(row.type);
  const parsedAmount = Number(row.amount_idr);
  const amount_idr = Number.isFinite(parsedAmount) ? Math.max(0, Math.round(parsedAmount)) : 0;
  const dateStr =
    typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date.trim())
      ? row.date.trim()
      : getTodayIsoDate();

  return {
    id: String(row.id),
    type,
    item: typeof row.item === 'string' && row.item.trim() ? row.item.trim() : 'Transaksi',
    category: normalizeCategory(row.category, type),
    funding_source: normalizeFundingSource(row.funding_source),
    amount_idr,
    date: dateStr,
    source: normalizeInputSource(row.input_source),
    confidence: normalizeConfidence(row.confidence),
    notes: typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : undefined,
    createdAt:
      typeof row.created_at === 'string' && row.created_at.trim()
        ? row.created_at
        : new Date().toISOString(),
  };
}

export function mapTransactionToInsertRow(
  tx: Omit<ExpenseTransaction, 'id' | 'createdAt'>,
  userId: string
): SupabaseTransactionInsert {
  return {
    user_id: userId,
    item: tx.item.trim(),
    type: tx.type,
    category: tx.category,
    funding_source: tx.funding_source,
    amount_idr: Math.max(0, Math.round(tx.amount_idr)),
    date: tx.date,
    input_source: tx.source,
    confidence: tx.confidence,
    notes: tx.notes?.trim() ? tx.notes.trim() : null,
  };
}

export function sortTransactionsNewestFirst(
  list: ExpenseTransaction[]
): ExpenseTransaction[] {
  return [...list].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function mapSupabaseAuthError(rawError: unknown, language: 'id' | 'en' = 'id'): string {
  const rawMessage =
    rawError && typeof rawError === 'object' && 'message' in rawError
      ? String((rawError as { message: unknown }).message)
      : typeof rawError === 'string'
        ? rawError
        : '';
  const lower = rawMessage.toLowerCase();
  const isEn = language === 'en';

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return isEn
      ? 'Incorrect email or password. Please double-check and try again.'
      : 'Email atau kata sandi salah. Periksa kembali lalu coba masuk lagi.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return isEn
      ? 'This email is already registered. Switch to the Sign In tab to log in.'
      : 'Email ini sudah terdaftar. Silakan pindah ke tab Masuk untuk login.';
  }
  if (lower.includes('email not confirmed')) {
    return isEn
      ? 'Email has not been confirmed yet. Please check your inbox first.'
      : 'Email belum dikonfirmasi. Periksa kotak masuk email Anda terlebih dahulu.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak_password')) {
    return isEn
      ? 'Password is too short. Please use at least 6 characters.'
      : 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (lower.includes('different from the old password') || lower.includes('same_password')) {
    return isEn
      ? 'Your new password must be different from your previous password.'
      : 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return isEn
      ? 'Invalid email format. Please check your email address.'
      : 'Format alamat email tidak valid. Pastikan penulisan email sudah benar.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('429')) {
    return isEn
      ? 'Too many attempts in a short time. Please wait a moment and try again.'
      : 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa saat lalu coba kembali.';
  }
  if (lower.includes('fetch') || lower.includes('network') || lower.includes('failed to fetch')) {
    return isEn
      ? 'Connection to the authentication server failed. Check your internet connection and retry.'
      : 'Koneksi ke server autentikasi terganggu. Periksa jaringan internet Anda dan coba lagi.';
  }
  return isEn
    ? 'Could not complete authentication. Please try again in a moment.'
    : 'Gagal memproses autentikasi akun. Silakan coba beberapa saat lagi.';
}

export function mapSupabaseDbError(rawError: unknown, language: 'id' | 'en' = 'id'): string {
  const rawMessage =
    rawError && typeof rawError === 'object' && 'message' in rawError
      ? String((rawError as { message: unknown }).message)
      : typeof rawError === 'string'
        ? rawError
        : '';
  const lower = rawMessage.toLowerCase();
  const isEn = language === 'en';

  if (lower.includes('permission denied for table')) {
    return isEn
      ? 'Database access for the authenticated role is not enabled on public.transactions in Supabase.'
      : 'Izin akses tabel transactions untuk role authenticated belum diaktifkan di Supabase (jalankan GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated).';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied') || lower.includes('42501')) {
    return isEn
      ? 'Data access was denied by account security policy. Please sign in again.'
      : 'Akses data ditolak oleh kebijakan keamanan akun. Silakan login ulang.';
  }
  if (lower.includes('jwt') || lower.includes('session') || lower.includes('expired')) {
    return isEn
      ? 'Your login session has expired. Please sign in again.'
      : 'Sesi login Anda telah berakhir. Silakan masuk kembali.';
  }
  if (lower.includes('fetch') || lower.includes('network') || lower.includes('failed to fetch')) {
    return isEn
      ? 'Could not connect to Supabase database. Please check your internet connection.'
      : 'Gagal terhubung ke database Supabase. Periksa koneksi internet Anda.';
  }
  return isEn
    ? 'A problem occurred while syncing data to the database. Please try again.'
    : 'Terjadi kendala saat menyinkronkan data ke database. Silakan coba lagi.';
}

export function getUserInitials(nameOrEmail: string | undefined | null): string {
  if (!nameOrEmail) return 'SP';
  const trimmed = nameOrEmail.trim();
  if (!trimmed) return 'SP';
  const base = trimmed.includes('@') ? trimmed.split('@')[0]?.trim() || '' : trimmed;
  if (!base) return 'SP';
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}
