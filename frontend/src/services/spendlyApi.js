import { getTodayIsoDate } from "../utils/expenseLogic";
class SpendlyApiError extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.name = "SpendlyApiError";
    this.status = status;
  }
}
async function parseJsonPayload(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const detail = payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string" ? payload.detail : `Permintaan gagal diproses (kode ${response.status}). Silakan coba lagi.`;
    throw new SpendlyApiError(detail, response.status);
  }
  return payload;
}
async function parseApiResponse(response) {
  const payload = await parseJsonPayload(response);
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.transactions)) {
    throw new SpendlyApiError("Respons server tidak valid. Coba ulangi beberapa saat lagi.", 502);
  }
  return payload;
}
function serializeTransactionsForAi(transactions) {
  return transactions.slice(0, 200).map((tx) => ({
    type: tx.type,
    item: tx.item,
    category: tx.category,
    funding_source: tx.funding_source,
    amount_idr: tx.amount_idr,
    date: tx.date,
    source: tx.source,
    confidence: tx.confidence
  }));
}
async function analyzeTextExpense(text) {
  const response = await fetch("/api/analyze/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      today: getTodayIsoDate()
    })
  });
  return parseApiResponse(response);
}
async function analyzeReceiptExpense(file, filename, note) {
  const formData = new FormData();
  formData.append("file", file, filename);
  formData.append("today", getTodayIsoDate());
  if (note && note.trim()) {
    formData.append("note", note.trim());
  }
  const response = await fetch("/api/analyze/receipt", {
    method: "POST",
    body: formData
  });
  return parseApiResponse(response);
}
async function analyzeAudioExpense(file, filename) {
  const formData = new FormData();
  formData.append("file", file, filename);
  formData.append("today", getTodayIsoDate());
  const response = await fetch("/api/analyze/audio", {
    method: "POST",
    body: formData
  });
  return parseApiResponse(response);
}
async function refreshWeeklySummaryAi(transactions, startDate, endDate) {
  const response = await fetch("/api/summary/weekly", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transactions: serializeTransactionsForAi(transactions),
      startDate,
      endDate
    })
  });
  const payload = await parseJsonPayload(response);
  if (!payload || typeof payload !== "object" || typeof payload.summary !== "string") {
    throw new SpendlyApiError("Ringkasan AI tidak valid. Coba perbarui lagi.", 502);
  }
  return payload.summary;
}
async function askSpendlyAnalytics(question, transactions) {
  const response = await fetch("/api/chat/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      transactions: serializeTransactionsForAi(transactions),
      today: getTodayIsoDate()
    })
  });
  const payload = await parseJsonPayload(response);
  if (!payload || typeof payload !== "object" || typeof payload.answer !== "string") {
    throw new SpendlyApiError("Jawaban Tanya Spendly tidak valid. Silakan coba lagi.", 502);
  }
  return payload.answer;
}
export {
  SpendlyApiError,
  analyzeAudioExpense,
  analyzeReceiptExpense,
  analyzeTextExpense,
  askSpendlyAnalytics,
  refreshWeeklySummaryAi
};
