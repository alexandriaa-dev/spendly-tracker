import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { formatDateId } from '../utils/expenseLogic';
import { getUserInitials, mapSupabaseAuthError } from '../utils/supabaseMapper';

interface AccountPageProps {
  user: User;
  displayName: string;
  isDemoAccount: boolean;
  onUserUpdated: (updatedUser: User) => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function AccountPage({
  user,
  displayName,
  isDemoAccount,
  onUserUpdated,
  onLogout,
  isLoggingOut,
}: AccountPageProps) {
  const email = user.email ?? 'pengguna@spendly.app';
  const joinedIso = user.created_at ? user.created_at.slice(0, 10) : null;
  const initials = getUserInitials(displayName || email);

  // Username form state
  const [usernameInput, setUsernameInput] = useState(displayName);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameSuccess, setUsernameSuccess] = useState<string | null>(null);

  // Password form state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setUsernameInput(displayName);
  }, [displayName]);

  async function handleUsernameSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSavingUsername) return;
    setUsernameError(null);
    setUsernameSuccess(null);

    const cleaned = usernameInput.trim();
    if (cleaned.length < 2) {
      setUsernameError('Username minimal terdiri dari 2 karakter.');
      return;
    }
    if (cleaned.length > 40) {
      setUsernameError('Username maksimal 40 karakter.');
      return;
    }

    setIsSavingUsername(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: {
          ...user.user_metadata,
          username: cleaned,
          full_name: cleaned,
        },
      });
      if (error) {
        setUsernameError(mapSupabaseAuthError(error));
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setUsernameSuccess('Username berhasil diperbarui dan langsung tampil di sapaan Beranda.');
    } catch (err) {
      setUsernameError(mapSupabaseAuthError(err));
    } finally {
      setIsSavingUsername(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSavingPassword) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 6) {
      setPasswordError('Kata sandi baru minimal harus terdiri dari 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok. Periksa kembali.');
      return;
    }

    setIsSavingPassword(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(mapSupabaseAuthError(error));
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Kata sandi akun berhasil diperbarui.');
    } catch (err) {
      setPasswordError(mapSupabaseAuthError(err));
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6" data-testid="account-page">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            Profil &amp; Keamanan
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
            Pengaturan Akun
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ubah username tampilan untuk personalisasi sapaan dan perbarui kata sandi akun Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40 whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isLoggingOut ? 'Keluar...' : 'Keluar (Logout)'}</span>
        </button>
      </div>

      {/* Profile Overview Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 font-mono text-lg font-bold text-white shadow-xs">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  data-testid="account-display-name"
                  className="truncate text-lg font-bold text-slate-900 dark:text-white"
                >
                  {displayName}
                </h2>
                {isDemoAccount ? (
                  <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/90 dark:text-sky-300">
                    Mode Demo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>Akun Aktif</span>
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{email}</span>
                </span>
                {joinedIso && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Bergabung {formatDateId(joinedIso)}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Forms: Username & Password */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Card 1: Edit Username */}
        <section
          aria-labelledby="account-username-heading"
          className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
              <UserIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="account-username-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Ubah Username
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Nama panggilan yang ditampilkan di profil sidebar dan sapaan harian Beranda.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleUsernameSubmit}
            data-testid="account-username-form"
            className="mt-5 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="account-email-readonly"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Email Terdaftar
              </label>
              <input
                id="account-email-readonly"
                type="email"
                value={email}
                readOnly
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="account-username-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Username / Nama Tampilan
              </label>
              <input
                id="account-username-input"
                data-testid="account-username-input"
                type="text"
                maxLength={40}
                value={usernameInput}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (usernameError) setUsernameError(null);
                  if (usernameSuccess) setUsernameSuccess(null);
                }}
                placeholder="Contoh: Diva, Budi Santoso"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
              />
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                2–40 karakter. Akan digunakan untuk sapaan personal seperti &ldquo;Selamat malam,{' '}
                {usernameInput.trim() || displayName}&rdquo;.
              </p>
            </div>

            {usernameError && (
              <div
                role="alert"
                data-testid="account-username-error"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <p className="leading-relaxed">{usernameError}</p>
              </div>
            )}

            {usernameSuccess && (
              <div
                role="status"
                data-testid="account-username-success"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <p className="leading-relaxed">{usernameSuccess}</p>
              </div>
            )}

            <button
              type="submit"
              data-testid="account-username-submit"
              disabled={isSavingUsername}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSavingUsername ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>Simpan Username</span>
              )}
            </button>
          </form>
        </section>

        {/* Card 2: Edit Password */}
        <section
          aria-labelledby="account-password-heading"
          className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="account-password-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Ubah Kata Sandi
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Gunakan kombinasi minimal 6 karakter agar keamanan akun Anda tetap terjaga.
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePasswordSubmit}
            data-testid="account-password-form"
            className="mt-5 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="account-new-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kata Sandi Baru
              </label>
              <div className="relative mt-1.5">
                <input
                  id="account-new-password"
                  data-testid="account-new-password-input"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="account-confirm-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative mt-1.5">
                <input
                  id="account-confirm-password"
                  data-testid="account-confirm-password-input"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Sembunyikan konfirmasi kata sandi'
                      : 'Tampilkan konfirmasi kata sandi'
                  }
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {passwordError && (
              <div
                role="alert"
                data-testid="account-password-error"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <p className="leading-relaxed">{passwordError}</p>
              </div>
            )}

            {passwordSuccess && (
              <div
                role="status"
                data-testid="account-password-success"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <p className="leading-relaxed">{passwordSuccess}</p>
              </div>
            )}

            <button
              type="submit"
              data-testid="account-password-submit"
              disabled={isSavingPassword}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700 sm:w-auto"
            >
              {isSavingPassword ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Memperbarui...</span>
                </>
              ) : (
                <span>Perbarui Kata Sandi</span>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
