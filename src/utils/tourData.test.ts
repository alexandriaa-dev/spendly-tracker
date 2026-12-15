import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOUR_STEPS,
  createTourDummyTransactions,
  getTourHighlightSummary,
} from './tourData';

test('TOUR_STEPS defines 6 ordered spotlight steps covering key screens', () => {
  assert.equal(TOUR_STEPS.length, 6);
  assert.deepEqual(
    TOUR_STEPS.map((s) => s.page),
    ['beranda', 'beranda', 'catat', 'riwayat', 'analitik', 'analitik']
  );
  for (const step of TOUR_STEPS) {
    assert.ok(step.targetSelector.includes('data-tour='));
  }
});

test('createTourDummyTransactions builds 8 localized temporary transactions with mixed types and 1 Needs Review item', () => {
  const idRows = createTourDummyTransactions('id', '2026-12-15');
  const enRows = createTourDummyTransactions('en', '2026-12-15');

  assert.equal(idRows.length, 8);
  assert.equal(enRows.length, 8);

  // Uses canonical Indonesian DB enums even in English mode
  assert.ok(enRows.some((tx) => tx.type === 'Pemasukan'));
  assert.ok(enRows.some((tx) => tx.type === 'Pengeluaran'));
  assert.equal(enRows.filter((tx) => tx.confidence === 'Perlu Cek').length, 1);
  assert.equal(idRows.filter((tx) => tx.confidence === 'Perlu Cek').length, 1);

  // All dates fall within the last 7 days ending on base date
  for (const tx of enRows) {
    assert.ok(tx.date >= '2026-12-09' && tx.date <= '2026-12-15', `Unexpected date ${tx.date}`);
    assert.ok(tx.id.startsWith('tour-tx-'));
  }

  // Localized item labels differ between id and en
  assert.notEqual(idRows[0].item, enRows[0].item);
});

test('getTourHighlightSummary returns non-empty localized overview text', () => {
  const idText = getTourHighlightSummary('id');
  const enText = getTourHighlightSummary('en');
  assert.ok(idText.length > 20);
  assert.ok(enText.length > 20);
  assert.notEqual(idText, enText);
});
