import type { AnalyzeApiResponse } from '../types';
import { getTodayIsoDate } from '../utils/expenseLogic';

export class SpendlyApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SpendlyApiError';
    this.status = status;
  }
}

async function parseApiResponse(response: Response): Promise<AnalyzeApiResponse> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === 'object' && 'detail' in payload && typeof (payload as { detail: unknown }).detail === 'string'
        ? (payload as { detail: string }).detail
        : `Permintaan gagal diproses (kode ${response.status}). Silakan coba lagi.`;
    throw new SpendlyApiError(detail, response.status);
  }

  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as AnalyzeApiResponse).transactions)) {
    throw new SpendlyApiError('Respons server tidak valid. Coba ulangi beberapa saat lagi.', 502);
  }

  return payload as AnalyzeApiResponse;
}

export async function analyzeTextExpense(text: string): Promise<AnalyzeApiResponse> {
  const response = await fetch('/api/analyze/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      today: getTodayIsoDate(),
    }),
  });
  return parseApiResponse(response);
}

export async function analyzeReceiptExpense(
  file: File | Blob,
  filename: string,
  note?: string
): Promise<AnalyzeApiResponse> {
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

export async function analyzeAudioExpense(
  file: File | Blob,
  filename: string
): Promise<AnalyzeApiResponse> {
  const formData = new FormData();
  formData.append('file', file, filename);
  formData.append('today', getTodayIsoDate());

  const response = await fetch('/api/analyze/audio', {
    method: 'POST',
    body: formData,
  });
  return parseApiResponse(response);
}
