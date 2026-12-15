import { getTodayIsoDate } from "../utils/expenseLogic";
class SpendlyApiError extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.name = "SpendlyApiError";
    this.status = status;
  }
}
async function parseJsonPayload(response, language = "id") {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const detail = payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string" ? payload.detail : language === "en" ? `Request could not be processed (code ${response.status}). Please try again.` : `Permintaan gagal diproses (kode ${response.status}). Silakan coba lagi.`;
    throw new SpendlyApiError(detail, response.status);
  }
  return payload;
}
async function parseApiResponse(response, language = "id") {
  const payload = await parseJsonPayload(response, language);
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.transactions)) {
    throw new SpendlyApiError(
      language === "en" ? "Invalid server response. Please try again in a moment." : "Respons server tidak valid. Coba ulangi beberapa saat lagi.",
      502
    );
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
async function analyzeTextExpense(text, defaultFundingSource, language = "id") {
  const response = await fetch("/api/analyze/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      today: getTodayIsoDate(),
      default_funding_source: defaultFundingSource,
      language
    })
  });
  return parseApiResponse(response, language);
}
async function analyzeReceiptExpense(file, filename, note, defaultFundingSource, language = "id") {
  const formData = new FormData();
  formData.append("file", file, filename);
  formData.append("today", getTodayIsoDate());
  formData.append("language", language);
  if (note && note.trim()) {
    formData.append("note", note.trim());
  }
  if (defaultFundingSource) {
    formData.append("default_funding_source", defaultFundingSource);
  }
  const response = await fetch("/api/analyze/receipt", {
    method: "POST",
    body: formData
  });
  return parseApiResponse(response, language);
}
async function analyzeAudioExpense(file, filename, defaultFundingSource, language = "id") {
  const formData = new FormData();
  formData.append("file", file, filename);
  formData.append("today", getTodayIsoDate());
  formData.append("language", language);
  if (defaultFundingSource) {
    formData.append("default_funding_source", defaultFundingSource);
  }
  const response = await fetch("/api/analyze/audio", {
    method: "POST",
    body: formData
  });
  return parseApiResponse(response, language);
}
async function refreshWeeklySummaryAi(transactions, startDate, endDate, language = "id") {
  const response = await fetch("/api/summary/weekly", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transactions: serializeTransactionsForAi(transactions),
      startDate,
      endDate,
      language
    })
  });
  const payload = await parseJsonPayload(response, language);
  if (!payload || typeof payload !== "object" || typeof payload.summary !== "string") {
    throw new SpendlyApiError(
      language === "en" ? "Weekly summary response was invalid. Please refresh again." : "Ringkasan mingguan tidak valid. Coba perbarui lagi.",
      502
    );
  }
  return payload.summary;
}
async function askSpendlyAnalytics(question, transactions, language = "id", history = []) {
  const todayIso = getTodayIsoDate();
  const compactHistory = history.filter((turn) => turn && typeof turn.content === "string" && turn.content.trim().length > 0).slice(-12).map((turn) => ({
    role: turn.role,
    content: turn.content.trim()
  }));
  const response = await fetch("/api/chat/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      transactions: serializeTransactionsForAi(transactions),
      history: compactHistory,
      today_date: todayIso,
      today: todayIso,
      language
    })
  });
  const payload = await parseJsonPayload(response, language);
  if (!payload || typeof payload !== "object" || typeof payload.answer !== "string") {
    throw new SpendlyApiError(
      language === "en" ? "Ask Spendly response was invalid. Please try again." : "Jawaban Tanya Spendly tidak valid. Silakan coba lagi.",
      502
    );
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
