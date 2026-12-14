import type { AnalyzeApiResponse, ExpenseTransaction } from '../types';
import { getTodayIsoDate } from '../utils/expenseLogic';

export class SpendlyApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SpendlyApiError';
    this.status = status;
  }
}

async function parseJsonPayload(response: Response): Promise<unknown> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload &&
      typeof payload === 'object' &&
      'detail' in payload &&
      typeof (payload as { detail: unknown }).detail === 'string'
        ? (payload as { detail: string }).detail
        : `Permintaan gagal diproses (kode ${response.status}). Silakan coba lagi.`;
    throw new SpendlyApiError(detail, response.status);
  }

  return payload;
}

async function parseApiResponse(response: Response): Promise<AnalyzeApiResponse> {
  const payload = await parseJsonPayload(response);
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as AnalyzeApiResponse).transactions)) {
    throw new SpendlyApiError('Respons server tidak valid. Coba ulangi beberapa saat lagi.', 502);
  }
  return payload as AnalyzeApiResponse;
}

function serializeTransactionsForAi(transactions: ExpenseTransaction[]) {
  return transactions.slice(0, 200).map((tx) => ({
    type: tx.type,
    item: tx.item,
    category: tx.category,
    funding_source: tx.funding_source,
    amount_idr: tx.amount_idr,
    date: tx.date,
    source: tx.source,
    confidence: tx.confidence,
  }));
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

export async function refreshWeeklySummaryAi(
  transactions: ExpenseTransaction[],
  startDate: string,
  endDate: string
): Promise<string> {
  const response = await fetch('/api/summary/weekly', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transactions: serializeTransactionsForAi(transactions),
      startDate,
      endDate,
    }),
  });
  const payload = await parseJsonPayload(response);
  if (
    !payload ||
    typeof payload !== 'object' ||
    typeof (payload as { summary?: unknown }).summary !== 'string'
  ) {
    throw new SpendlyApiError('Ringkasan AI tidak valid. Coba perbarui lagi.', 502);
  }
  return (payload as { summary: string }).summary;
}

export async function askSpendlyAnalytics(
  question: string,
  transactions: ExpenseTransaction[]
): Promise<string> {
  const response = await fetch('/api/chat/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      transactions: serializeTransactionsForAi(transactions),
      today: getTodayIsoDate(),
    }),
  });
  const payload = await parseJsonPayload(response);
  if (
    !payload ||
    typeof payload !== 'object' ||
    typeof (payload as { answer?: unknown }).answer !== 'string'
  ) {
    throw new SpendlyApiError('Jawaban Tanya Spendly tidak valid. Silakan coba lagi.', 502);
  }
  return (payload as { answer: string }).answer;
}
