import { FUNDING_SOURCES } from "../types";
const STORAGE_KEY_PREFERENCES = "spendly_prefs_v1";
const DEFAULT_APP_PREFERENCES = {
  defaultFundingSource: "Tunai",
  confirmBeforeDelete: true,
  showWeeklySummary: true
};
function getDefaultStorage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}
function isValidFundingSource(value) {
  return typeof value === "string" && FUNDING_SOURCES.includes(value);
}
function normalizeAppPreferences(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_APP_PREFERENCES };
  }
  const obj = raw;
  return {
    defaultFundingSource: isValidFundingSource(obj.defaultFundingSource) ? obj.defaultFundingSource : DEFAULT_APP_PREFERENCES.defaultFundingSource,
    confirmBeforeDelete: typeof obj.confirmBeforeDelete === "boolean" ? obj.confirmBeforeDelete : DEFAULT_APP_PREFERENCES.confirmBeforeDelete,
    showWeeklySummary: typeof obj.showWeeklySummary === "boolean" ? obj.showWeeklySummary : DEFAULT_APP_PREFERENCES.showWeeklySummary
  };
}
function loadAppPreferences(storage = getDefaultStorage()) {
  if (!storage) return { ...DEFAULT_APP_PREFERENCES };
  try {
    const raw = storage.getItem(STORAGE_KEY_PREFERENCES);
    if (!raw) return { ...DEFAULT_APP_PREFERENCES };
    return normalizeAppPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_PREFERENCES };
  }
}
function saveAppPreferences(prefs, storage = getDefaultStorage()) {
  const normalized = normalizeAppPreferences(prefs);
  if (!storage) return normalized;
  try {
    storage.setItem(STORAGE_KEY_PREFERENCES, JSON.stringify(normalized));
  } catch {
  }
  return normalized;
}
function getTutorialSeenKey(userId) {
  return `spendly_tutorial_seen_${userId}`;
}
function hasSeenTutorial(userId, storage = getDefaultStorage()) {
  if (!userId || !storage) return true;
  try {
    const val = storage.getItem(getTutorialSeenKey(userId));
    return val === "true" || val === "1";
  } catch {
    return false;
  }
}
function markTutorialSeen(userId, storage = getDefaultStorage()) {
  if (!userId || !storage) return;
  try {
    storage.setItem(getTutorialSeenKey(userId), "true");
  } catch {
  }
}
export {
  DEFAULT_APP_PREFERENCES,
  STORAGE_KEY_PREFERENCES,
  getTutorialSeenKey,
  hasSeenTutorial,
  loadAppPreferences,
  markTutorialSeen,
  normalizeAppPreferences,
  saveAppPreferences
};
