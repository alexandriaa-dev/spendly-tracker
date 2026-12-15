import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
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
import { useLanguage } from '../i18n/LanguageContext';
import { supabase } from '../lib/supabaseClient';
import type { ThemeMode } from '../types';
import { mapSupabaseAuthError } from '../utils/supabaseMapper';

type AuthTab = 'login' | 'register';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthSuccessStart?: () => void;
}

export function AuthScreen({ theme, onToggleTheme, onAuthSuccessStart }: AuthScreenProps) {
  const { language, setLanguage, t } = useLanguage();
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
      setErrorMessage(t.auth.invalidEmailError);
      return;
    }
    if (password.length < 6) {
      setErrorMessage(t.auth.shortPasswordError);
      return;
    }
    if (activeTab === 'register' && password !== confirmPassword) {
      setErrorMessage(t.auth.passwordMismatchError);
      return;
    }

    setIsSubmitting(true);
    try {
      if (activeTab === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanedEmail,
          password,
        });
        if (error) {
          setErrorMessage(mapSupabaseAuthError(error, language));
          return;
        }
        if (data.session) {
          onAuthSuccessStart?.();
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanedEmail,
          password,
        });
        if (error) {
          setErrorMessage(mapSupabaseAuthError(error, language));
          return;
        }
        if (data.session) {
          onAuthSuccessStart?.();
          return;
        }
        if (data.user && !data.session) {
          setStatusMessage(t.auth.registerCheckEmail);
          setActiveTab('login');
          setConfirmPassword('');
        }
      }
    } catch (err) {
      setErrorMessage(mapSupabaseAuthError(err, language));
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
                  <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="text-lg font-bold tracking-tight text-white">Spendly</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="auth-language-toggle"
                  onClick={() => setLanguage(language === 'id' ? 'en' : 'id')}
                  aria-label={t.auth.changeLanguageLabel}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/15"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  <span>{language === 'id' ? 'ID' : 'EN'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={
                    theme === 'dark' ? t.auth.toggleThemeLightAria : t.auth.toggleThemeDarkAria
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-100 transition-colors hover:bg-white/15"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4 text-sky-200" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="py-1">
              <p className="text-xs font-semibold tracking-wide text-sky-300">{t.auth.eyebrow}</p>
              <h1 className="mt-2 text-2xl font-bold leading-[1.18] tracking-tight text-white sm:text-[28px] xl:text-[32px] [text-wrap:balance]">
                {t.auth.headline}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{t.auth.subheadline}</p>

              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      {t.auth.feature1Title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      {t.auth.feature1Desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                    <Receipt className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      {t.auth.feature2Title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      {t.auth.feature2Desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-snug text-white">
                      {t.auth.feature3Title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-300">
                      {t.auth.feature3Desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="border-t border-white/10 pt-3 text-xs text-slate-400">{t.auth.footer}</p>
          </div>
        </section>

        {/* Right Authentication Form */}
        <section className="flex items-center justify-center px-5 py-8 sm:px-10 lg:col-span-6 lg:px-12">
          <div className="mx-auto w-full max-w-md">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              {/* Segmented Tabs */}
              <div
                role="tablist"
                aria-label={t.auth.tabListAria}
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
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t.auth.tabLogin}
                </button>
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-register"
                  aria-selected={activeTab === 'register'}
                  onClick={() => switchTab('register')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === 'register'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t.auth.tabRegister}
                </button>
              </div>

              <div className="mt-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {activeTab === 'login' ? t.auth.loginTitle : t.auth.registerTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeTab === 'login' ? t.auth.loginSubtitle : t.auth.registerSubtitle}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.emailLabel}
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
                      placeholder={t.auth.emailPlaceholder}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.auth.passwordLabel}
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
                      placeholder={t.auth.passwordPlaceholder}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? t.auth.hidePasswordAria : t.auth.showPasswordAria}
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
                      {t.auth.confirmPasswordLabel}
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
                        placeholder={t.auth.confirmPasswordPlaceholder}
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
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">{errorMessage}</p>
                  </div>
                )}

                {statusMessage && (
                  <div
                    role="status"
                    data-testid="auth-status-alert"
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">{statusMessage}</p>
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="auth-submit-btn"
                  disabled={busy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>
                        {activeTab === 'login' ? t.auth.submittingLogin : t.auth.submittingRegister}
                      </span>
                    </>
                  ) : (
                    <span>
                      {activeTab === 'login' ? t.auth.submitLogin : t.auth.submitRegister}
                    </span>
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
