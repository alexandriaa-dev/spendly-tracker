import { FUNDING_SOURCES, type AppPreferences, type FundingSource } from '../types';

export const STORAGE_KEY_PREFERENCES = 'spendly_prefs_v1';

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  defaultFundingSource: 'Tunai',
  confirmBeforeDelete: true,
  showWeeklySummary: true,
};

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidFundingSource(value: unknown): value is FundingSource {
  return typeof value === 'string' && (FUNDING_SOURCES as readonly string[]).includes(value);
}

export function normalizeAppPreferences(raw: unknown): AppPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  return {
    defaultFundingSource: isValidFundingSource(obj.defaultFundingSource)
      ? obj.defaultFundingSource
      : DEFAULT_APP_PREFERENCES.defaultFundingSource,
    confirmBeforeDelete:
      typeof obj.confirmBeforeDelete === 'boolean'
        ? obj.confirmBeforeDelete
        : DEFAULT_APP_PREFERENCES.confirmBeforeDelete,
    showWeeklySummary:
      typeof obj.showWeeklySummary === 'boolean'
        ? obj.showWeeklySummary
        : DEFAULT_APP_PREFERENCES.showWeeklySummary,
  };
}

export function loadAppPreferences(storage: StorageLike | null = getDefaultStorage()): AppPreferences {
  if (!storage) return { ...DEFAULT_APP_PREFERENCES };
  try {
    const raw = storage.getItem(STORAGE_KEY_PREFERENCES);
    if (!raw) return { ...DEFAULT_APP_PREFERENCES };
    return normalizeAppPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_PREFERENCES };
  }
}

export function saveAppPreferences(
  prefs: AppPreferences,
  storage: StorageLike | null = getDefaultStorage()
): AppPreferences {
  const normalized = normalizeAppPreferences(prefs);
  if (!storage) return normalized;
  try {
    storage.setItem(STORAGE_KEY_PREFERENCES, JSON.stringify(normalized));
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
  return normalized;
}

export function getTutorialSeenKey(userId: string): string {
  return `spendly_tutorial_seen_${userId}`;
}

export function hasSeenTutorial(
  userId: string,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!userId || !storage) return true;
  try {
    const val = storage.getItem(getTutorialSeenKey(userId));
    return val === 'true' || val === '1';
  } catch {
    return false;
  }
}

export function markTutorialSeen(
  userId: string,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!userId || !storage) return;
  try {
    storage.setItem(getTutorialSeenKey(userId), 'true');
  } catch {
    // Ignore storage write errors
  }
}
