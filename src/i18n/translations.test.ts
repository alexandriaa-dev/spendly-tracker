import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY_LANGUAGE,
  TRANSLATIONS,
  getSavedLanguage,
  saveLanguage,
  translateCategory,
  translateConfidence,
  translateFundingSource,
  translateInputSource,
  translateTransactionType,
} from './translations';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('getSavedLanguage and saveLanguage persist id and en values', () => {
  const storage = createMemoryStorage();
  assert.equal(getSavedLanguage(storage), null);

  saveLanguage('en', storage);
  assert.equal(storage.getItem(STORAGE_KEY_LANGUAGE), 'en');
  assert.equal(getSavedLanguage(storage), 'en');

  saveLanguage('id', storage);
  assert.equal(getSavedLanguage(storage), 'id');
});

test('getSavedLanguage ignores unknown values safely', () => {
  const storage = createMemoryStorage();
  storage.setItem(STORAGE_KEY_LANGUAGE, 'fr');
  assert.equal(getSavedLanguage(storage), null);
});

test('canonical enum display translators map Indonesian DB values to English cleanly', () => {
  assert.equal(translateCategory('Makanan & Minuman', 'id'), 'Makanan & Minuman');
  assert.equal(translateCategory('Makanan & Minuman', 'en'), 'Food & Drinks');
  assert.equal(translateCategory('Semua', 'en'), 'All Categories');

  assert.equal(translateFundingSource('Tunai', 'id'), 'Tunai');
  assert.equal(translateFundingSource('Tunai', 'en'), 'Cash');
  assert.equal(translateFundingSource('Transfer Bank', 'en'), 'Bank Transfer');

  assert.equal(translateTransactionType('Pemasukan', 'en'), 'Income');
  assert.equal(translateTransactionType('Pengeluaran', 'en'), 'Expense');

  assert.equal(translateInputSource('Suara', 'en'), 'Voice');
  assert.equal(translateInputSource('Struk', 'en'), 'Receipt');
  assert.equal(translateInputSource('Teks', 'en'), 'Text');

  assert.equal(translateConfidence('Perlu Cek', 'en'), 'Needs Review');
  assert.equal(translateConfidence('Tinggi', 'en'), 'High');
});

test('both id and en dictionaries define all tour steps and quick questions', () => {
  assert.equal(TRANSLATIONS.id.analytics.quickQuestions.length, 4);
  assert.equal(TRANSLATIONS.en.analytics.quickQuestions.length, 4);
  assert.equal(Object.keys(TRANSLATIONS.id.tour.steps).length, 6);
  assert.equal(Object.keys(TRANSLATIONS.en.tour.steps).length, 6);
  assert.ok(TRANSLATIONS.en.nav.beranda === 'Dashboard');
  assert.ok(TRANSLATIONS.id.nav.beranda === 'Beranda');
});
