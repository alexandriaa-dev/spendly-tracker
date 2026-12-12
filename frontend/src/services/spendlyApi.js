import { getTodayIsoDate } from '../utils/expenseLogic';

async function parseApiResponse(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload.detail === 'string'
        ? payload.detail
        : `Permintaan gagal diproses (kode ${response.status}). Silakan coba lagi.`;
    throw new Error(detail);
  }

  if (!payload || !Array.isArray(payload.transactions)) {
    throw new Error('Respons server tidak valid. Coba ulangi beberapa saat lagi.');
  }
  return payload;
}

export async function analyzeTextExpense(text) {
  const response = await fetch('/api/analyze/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, today: getTodayIsoDate() }),
  });
  return parseApiResponse(response);
}

export async function analyzeReceiptExpense(file, filename, note) {
  const formData = new FormData();
  formData.append('file', file, filename);
  formData.append('today', getTodayIsoDate());
  if (note && note.trim()) {
    formData.append('note', note.trim());
  }
  const response = await fetch('/api/analyze/receipt', {
    method: 'POST',
    body: formData,
  });
  return parseApiResponse(response);
}

export async function analyzeAudioExpense(file, filename) {
  const formData = new FormData();
  formData.append('file', file, filename);
  formData.append('today', getTodayIsoDate());
  const response = await fetch('/api/analyze/audio', {
    method: 'POST',
    body: formData,
  });
  return parseApiResponse(response);
}
