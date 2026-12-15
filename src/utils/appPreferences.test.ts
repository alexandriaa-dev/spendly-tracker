import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APP_PREFERENCES,
  getTutorialSeenKey,
  hasSeenTutorial,
  loadAppPreferences,
  markTutorialSeen,
  normalizeAppPreferences,
  saveAppPreferences,
} from './appPreferences';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('normalizeAppPreferences returns safe defaults for invalid or partial payloads', () => {
  assert.deepEqual(normalizeAppPreferences(null), DEFAULT_APP_PREFERENCES);
  assert.deepEqual(normalizeAppPreferences({ defaultFundingSource: 'Invalid' }), DEFAULT_APP_PREFERENCES);
  assert.deepEqual(
    normalizeAppPreferences({
      defaultFundingSource: 'QRIS / E-Wallet',
      confirmBeforeDelete: false,
      showWeeklySummary: false,
    }),
    {
      defaultFundingSource: 'QRIS / E-Wallet',
      confirmBeforeDelete: false,
      showWeeklySummary: false,
    }
  );
});

test('saveAppPreferences and loadAppPreferences persist cleanly across calls', () => {
  const originalWindow = globalThis.window;
  const storage = createMemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: storage },
    configurable: true,
  });

  try {
    assert.deepEqual(loadAppPreferences(), DEFAULT_APP_PREFERENCES);
    const saved = saveAppPreferences({
      defaultFundingSource: 'Transfer Bank',
      confirmBeforeDelete: false,
      showWeeklySummary: true,
    });
    assert.equal(saved.defaultFundingSource, 'Transfer Bank');
    assert.deepEqual(loadAppPreferences(), saved);
  } finally {
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
    });
  }
});

test('onboarding tutorial seen state tracks per userId using spendly_tutorial_seen_<user_id>', () => {
  const originalWindow = globalThis.window;
  const storage = createMemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: storage },
    configurable: true,
  });

  try {
    assert.equal(getTutorialSeenKey('user-123'), 'spendly_tutorial_seen_user-123');
    assert.equal(hasSeenTutorial('user-123'), false);
    assert.equal(hasSeenTutorial('user-456'), false);

    markTutorialSeen('user-123');
    assert.equal(hasSeenTutorial('user-123'), true);
    assert.equal(hasSeenTutorial('user-456'), false);
    assert.equal(storage.getItem('spendly_tutorial_seen_user-123'), 'true');
  } finally {
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
    });
  }
});
