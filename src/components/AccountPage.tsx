import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  Banknote,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  Moon,
  Palette,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { supabase } from '../lib/supabaseClient';
import {
  FUNDING_SOURCES,
  type AppPreferences,
  type FundingSource,
  type Language,
  type ThemeMode,
} from '../types';
import { formatDateId } from '../utils/expenseLogic';
import { getUserInitials, mapSupabaseAuthError } from '../utils/supabaseMapper';

interface AccountPageProps {
  user: User;
  displayName: string;
  isDemoAccount: boolean;
  theme: ThemeMode;
  onChangeTheme: (nextTheme: ThemeMode) => void;
  preferences: AppPreferences;
  onChangePreferences: (nextPrefs: AppPreferences) => void;
  onOpenTutorial: () => void;
  onUserUpdated: (updatedUser: User) => void;
}

const FUNDING_OPTION_ICONS: Record<FundingSource, typeof Banknote> = {
  Tunai: Banknote,
  'QRIS / E-Wallet': QrCode,
  'Transfer Bank': Building2,
  'Kartu Debit/Kredit': CreditCard,
};

export function AccountPage({
  user,
  displayName,
  isDemoAccount,
  theme,
  onChangeTheme,
  preferences,
  onChangePreferences,
  onOpenTutorial,
  onUserUpdated,
}: AccountPageProps) {
  const { language, setLanguage, t, tFunding } = useLanguage();

  const email = user.email ?? 'user@spendly.app';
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

  // Lightweight confirmation toast for app preferences
  const [prefsSavedNotice, setPrefsSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setUsernameInput(displayName);
  }, [displayName]);

  useEffect(() => {
    if (!prefsSavedNotice) return;
    const timeoutId = window.setTimeout(() => setPrefsSavedNotice(null), 2600);
    return () => window.clearTimeout(timeoutId);
  }, [prefsSavedNotice]);

  function updatePreference<K extends keyof AppPreferences>(
    key: K,
    value: AppPreferences[K],
    notice: string
  ) {
    onChangePreferences({ ...preferences, [key]: value });
    setPrefsSavedNotice(notice);
  }

  function handleLanguageSelect(nextLang: Language) {
    setLanguage(nextLang);
    setPrefsSavedNotice(
      nextLang === 'en' ? 'Language switched to English.' : 'Bahasa diubah ke Bahasa Indonesia.'
    );
  }

  async function handleUsernameSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSavingUsername) return;
    setUsernameError(null);
    setUsernameSuccess(null);

    const cleaned = usernameInput.trim();
    if (cleaned.length < 2) {
      setUsernameError(t.account.usernameTooShort);
      return;
    }
    if (cleaned.length > 40) {
      setUsernameError(t.account.usernameTooLong);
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
        setUsernameError(mapSupabaseAuthError(error, language));
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setUsernameSuccess(t.account.usernameSuccess);
    } catch (err) {
      setUsernameError(mapSupabaseAuthError(err, language));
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
      setPasswordError(t.account.passwordTooShort);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.account.passwordMismatch);
      return;
    }

    setIsSavingPassword(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(mapSupabaseAuthError(error, language));
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(t.account.passwordSuccess);
    } catch (err) {
      setPasswordError(mapSupabaseAuthError(err, language));
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-8" data-testid="account-page">
      {/* Header (No Logout button here — Logout belongs exclusively in sidebar/navbar) */}
      <div>
        <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
          {t.account.eyebrow}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] [text-wrap:balance] dark:text-white">
          {t.account.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.account.subtitle}</p>
      </div>

      {/* SECTION 1: ACCOUNT */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            {t.account.sectionAccount}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t.account.sectionAccountSub}
          </span>
        </div>

        {/* Profile Overview Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 font-mono text-lg font-bold text-white shadow-sm">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  data-testid="account-display-name"
                  className="truncate text-lg font-bold text-slate-900 dark:text-white"
                >
                  {displayName}
                </h3>
                {isDemoAccount ? (
                  <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/90 dark:text-sky-300">
                    {t.nav.demoAccount}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>{t.account.activeSessionBadge}</span>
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
                    <span>
                      {t.account.memberSincePrefix} {formatDateId(joinedIso, language)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Two-Column Forms: Username & Password */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Card 1: Edit Username */}
          <section
            aria-labelledby="account-username-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                <UserIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="account-username-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.usernameTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.usernameDesc}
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
                  {t.account.registeredEmailLabel}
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
                  {t.account.usernameFieldLabel}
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
                  placeholder={t.account.usernamePlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                />
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                  {t.account.usernameHintPrefix} &ldquo;
                  {language === 'en' ? 'Good evening,' : 'Selamat malam,'}{' '}
                  {usernameInput.trim() || displayName}&rdquo;.
                </p>
              </div>

              {usernameError && (
                <div
                  role="alert"
                  data-testid="account-username-error"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">{usernameError}</p>
                </div>
              )}

              {usernameSuccess && (
                <div
                  role="status"
                  data-testid="account-username-success"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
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
                    <span>{t.account.usernameSaving}</span>
                  </>
                ) : (
                  <span>{t.account.usernameSaveBtn}</span>
                )}
              </button>
            </form>
          </section>

          {/* Card 2: Edit Password */}
          <section
            aria-labelledby="account-password-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="account-password-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.passwordTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.passwordDesc}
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
                  {t.account.newPasswordLabel}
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
                    placeholder={t.account.newPasswordPlaceholder}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? t.auth.hidePasswordAria : t.auth.showPasswordAria}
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
                  {t.account.confirmPasswordLabel}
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
                    placeholder={t.account.confirmPasswordPlaceholder}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? t.auth.hidePasswordAria : t.auth.showPasswordAria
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
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">{passwordError}</p>
                </div>
              )}

              {passwordSuccess && (
                <div
                  role="status"
                  data-testid="account-password-success"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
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
                    <span>{t.account.passwordSaving}</span>
                  </>
                ) : (
                  <span>{t.account.passwordSaveBtn}</span>
                )}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* SECTION 2: APP SETTINGS */}
      <div className="space-y-5" data-testid="app-settings-section">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            {t.account.sectionSettings}
          </h2>
          {prefsSavedNotice ? (
            <span
              role="status"
              data-testid="prefs-saved-notice"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{prefsSavedNotice}</span>
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.account.sectionSettingsSub}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Card 3: Theme */}
          <section
            aria-labelledby="settings-theme-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-sky-400">
                <Palette className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="settings-theme-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.themeTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.themeDesc}
                </p>
              </div>
            </div>

            <div
              className="mt-5 grid grid-cols-2 gap-3"
              role="group"
              aria-label={t.account.themeTitle}
            >
              <button
                type="button"
                data-testid="theme-option-light"
                aria-pressed={theme === 'light'}
                onClick={() => {
                  onChangeTheme('light');
                  setPrefsSavedNotice(
                    language === 'en' ? 'Light theme enabled.' : 'Tema Terang diaktifkan.'
                  );
                }}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                  theme === 'light'
                    ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300 dark:border-sky-400 dark:bg-blue-950/50 dark:ring-sky-500/40'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-300">
                  <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.account.themeLightTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.account.themeLightDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                data-testid="theme-option-dark"
                aria-pressed={theme === 'dark'}
                onClick={() => {
                  onChangeTheme('dark');
                  setPrefsSavedNotice(
                    language === 'en' ? 'Dark theme enabled.' : 'Tema Gelap diaktifkan.'
                  );
                }}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                  theme === 'dark'
                    ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300 dark:border-sky-400 dark:bg-blue-950/50 dark:ring-sky-500/40'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-sky-300 dark:bg-slate-700">
                  <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.account.themeDarkTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.account.themeDarkDesc}
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Card 4: Language Switcher */}
          <section
            aria-labelledby="settings-language-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="settings-language-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.languageTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.languageDesc}
                </p>
              </div>
            </div>

            <div
              className="mt-5 grid grid-cols-2 gap-3"
              role="group"
              aria-label={t.account.languageTitle}
            >
              <button
                type="button"
                data-testid="lang-setting-id"
                aria-pressed={language === 'id'}
                onClick={() => handleLanguageSelect('id')}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                  language === 'id'
                    ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300 dark:border-sky-400 dark:bg-blue-950/50 dark:ring-sky-500/40'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white dark:bg-blue-600">
                  ID
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Bahasa Indonesia
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.account.languageIdDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                data-testid="lang-setting-en"
                aria-pressed={language === 'en'}
                onClick={() => handleLanguageSelect('en')}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                  language === 'en'
                    ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300 dark:border-sky-400 dark:bg-blue-950/50 dark:ring-sky-500/40'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-mono text-xs font-bold text-white dark:bg-sky-500">
                  EN
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">English</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.account.languageEnDesc}
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Card 5: Default Funding Source */}
          <section
            aria-labelledby="settings-funding-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="settings-funding-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.fundingTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.fundingDesc}
                </p>
              </div>
            </div>

            <div
              className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              role="group"
              aria-label={t.account.fundingTitle}
            >
              {FUNDING_SOURCES.map((source) => {
                const Icon = FUNDING_OPTION_ICONS[source];
                const isSelected = preferences.defaultFundingSource === source;
                const displaySource = tFunding(source);
                return (
                  <button
                    key={source}
                    type="button"
                    data-testid={`default-funding-${source}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      updatePreference(
                        'defaultFundingSource',
                        source,
                        `${t.account.fundingActivePrefix} ${displaySource}.`
                      )
                    }
                    className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/70 text-blue-800 ring-1 ring-blue-300 dark:border-sky-400 dark:bg-blue-950/50 dark:text-sky-200 dark:ring-sky-500/40'
                        : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected
                          ? 'text-blue-600 dark:text-sky-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{displaySource}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 6: Additional Preferences */}
          <section
            aria-labelledby="settings-prefs-heading"
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="settings-prefs-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.prefsExtraTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t.account.prefsExtraDesc}
                </p>
              </div>
            </div>

            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.account.confirmDeleteTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t.account.confirmDeleteDesc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="toggle-confirm-delete"
                  aria-checked={preferences.confirmBeforeDelete}
                  aria-label={t.account.confirmDeleteTitle}
                  onClick={() =>
                    updatePreference(
                      'confirmBeforeDelete',
                      !preferences.confirmBeforeDelete,
                      t.account.prefsSavedNotice
                    )
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    preferences.confirmBeforeDelete
                      ? 'bg-blue-600 dark:bg-sky-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${
                      preferences.confirmBeforeDelete ? 'translate-x-[22px]' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.account.showWeeklyTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t.account.showWeeklyDesc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="toggle-weekly-summary"
                  aria-checked={preferences.showWeeklySummary}
                  aria-label={t.account.showWeeklyTitle}
                  onClick={() =>
                    updatePreference(
                      'showWeeklySummary',
                      !preferences.showWeeklySummary,
                      t.account.prefsSavedNotice
                    )
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    preferences.showWeeklySummary
                      ? 'bg-blue-600 dark:bg-sky-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${
                      preferences.showWeeklySummary ? 'translate-x-[22px]' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Card 7: Interactive Guide Replay (Full width on lg so grid stays balanced) */}
          <section
            aria-labelledby="settings-tutorial-heading"
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900/90"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="settings-tutorial-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  {t.account.guideTitle}
                </h3>
                <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {t.account.guideDesc}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="open-tutorial-btn"
              onClick={onOpenTutorial}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100/80 dark:border-sky-800/60 dark:bg-blue-950/50 dark:text-sky-300 dark:hover:bg-blue-950 whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>{t.account.guideReplayBtn}</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
