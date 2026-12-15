import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Mic,
  Moon,
  Receipt,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import type { ThemeMode } from '../types';
import { mapSupabaseAuthError } from '../utils/supabaseMapper';

type AuthTab = 'login' | 'register';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function AuthScreen({ theme, onToggleTheme }: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  function switchTab(next: AuthTab) {
    setActiveTab(next);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setErrorMessage('Masukkan alamat email yang valid terlebih dahulu.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal harus terdiri dari 6 karakter.');
      return;
    }
    if (activeTab === 'register' && password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok. Periksa kembali.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (activeTab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanedEmail,
          password,
        });
        if (error) {
          setErrorMessage(mapSupabaseAuthError(error));
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanedEmail,
          password,
        });
        if (error) {
          setErrorMessage(mapSupabaseAuthError(error));
          return;
        }
        if (data.user && !data.session) {
          setStatusMessage(
            'Akun berhasil dibuat! Silakan cek kotak masuk email Anda untuk konfirmasi, atau langsung masuk pada tab Masuk.'
          );
          setActiveTab('login');
          setConfirmPassword('');
        }
      }
    } catch (err) {
      setErrorMessage(mapSupabaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const busy = isSubmitting;

  return (
    <div
      data-testid="auth-screen"
      className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100"
    >
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Value Proposition Panel */}
        <section className="relative flex flex-col bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 px-6 py-6 text-white sm:px-10 sm:py-8 lg:col-span-6 lg:px-12 lg:py-7 xl:px-16 xl:py-9">
          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-5 lg:gap-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                  <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-lg font-bold tracking-tight text-white">Spendly</span>
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-100 transition-colors hover:bg-white/15"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-sky-200" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="py-1">
              <p className="text-xs font-semibold tracking-wide text-sky-300">
                Pencatat Keuangan Harian Multimodal AI
              </p>
              <h1 className="mt-2 text-2xl font-bold leading-[1.18] tracking-tight text-white sm:text-[28px] xl:text-[32px] [text-wrap:balance]">
                Catat pemasukan &amp; pengeluaran dalam hitungan detik, tersimpan aman per akun.
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                Cukup rekam suara santai, unggah foto struk kertas atau screenshot QRIS/m-banking,
                atau ketik catatan bebas. Seluruh riwayat Anda tersinkronisasi otomatis ke cloud.
              </p>

              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      Input Suara, Struk, QRIS &amp; Prompt Cepat
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      Google Gemini memisahkan item pemasukan, pengeluaran, kategori, serta sumber
                      dana otomatis.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                    <Receipt className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      Ringkasan 7 Hari &amp; Tanya Spendly AI
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      Pantau arus kas bersih mingguan dan ajukan pertanyaan langsung atas riwayat
                      transaksi Anda sendiri.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      Isolasi Data Ketat dengan Supabase PostgreSQL
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      Setiap akun dilindungi autentikasi dan Row Level Security sehingga catatan
                      Anda hanya bisa diakses oleh Anda.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="border-t border-white/10 pt-3 text-xs text-slate-400">
              Spendly · Google Gemini Multimodal &amp; Supabase Cloud Persistence
            </p>
          </div>
        </section>

        {/* Right Authentication Form */}
        <section className="flex items-center justify-center px-5 py-8 sm:px-10 lg:col-span-6 lg:px-12">
          <div className="mx-auto w-full max-w-md">
            {/* Login / Register Card */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              {/* Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Pilih masuk atau daftar akun"
                className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-login"
                  aria-selected={activeTab === 'login'}
                  onClick={() => switchTab('login')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === 'login'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-register"
                  aria-selected={activeTab === 'register'}
                  onClick={() => switchTab('register')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === 'register'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              <div className="mt-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {activeTab === 'login' ? 'Masuk ke Spendly' : 'Buat Akun Spendly Baru'}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeTab === 'login'
                    ? 'Akses riwayat transaksi dan analitik AI Anda dari perangkat mana saja.'
                    : 'Mulai dengan catatan bersih khusus milik Anda, terpisah dari akun lain.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Alamat Email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      data-testid="auth-email-input"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="nama@email.com"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      data-testid="auth-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {activeTab === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <div className="relative mt-1.5">
                      <Lock
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-confirm-password"
                        data-testid="auth-confirm-password-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Ulangi kata sandi Anda"
                        className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                      />
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    data-testid="auth-error-alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                )}

                {statusMessage && (
                  <div
                    role="status"
                    data-testid="auth-status-alert"
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <p className="leading-relaxed">{statusMessage}</p>
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="auth-submit-btn"
                  disabled={busy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{activeTab === 'login' ? 'Memverifikasi...' : 'Mendaftarkan...'}</span>
                    </>
                  ) : (
                    <span>{activeTab === 'login' ? 'Masuk ke Akun' : 'Daftar & Mulai Catat'}</span>
                  )}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
