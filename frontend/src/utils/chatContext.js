function subtractDaysIso(isoDate, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() - days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function sanitizeChatHistory(rawHistory, maxMessages = 12) {
  if (!Array.isArray(rawHistory)) return [];
  const valid = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry;
    const role = obj.role === "assistant" || obj.role === "model" ? "assistant" : obj.role === "user" ? "user" : null;
    if (!role) continue;
    const content = typeof obj.content === "string" ? obj.content.trim() : "";
    if (!content) continue;
    valid.push({
      role,
      content: content.slice(0, 2e3)
    });
  }
  const limit = Math.max(0, Math.floor(maxMessages));
  return limit === 0 ? [] : valid.slice(-limit);
}
function emptyPeriodSummary() {
  return {
    income_idr: 0,
    expense_idr: 0,
    net_cashflow_idr: 0,
    income_count: 0,
    expense_count: 0,
    transaction_count: 0
  };
}
function accumulatePeriod(target, tx) {
  target.transaction_count += 1;
  if (tx.type === "Pemasukan") {
    target.income_idr += tx.amount_idr;
    target.income_count += 1;
  } else {
    target.expense_idr += tx.amount_idr;
    target.expense_count += 1;
  }
  target.net_cashflow_idr = target.income_idr - target.expense_idr;
}
function buildLiveAccountState(transactions, todayIso) {
  const start7d = subtractDaysIso(todayIso, 6);
  const allTime = emptyPeriodSummary();
  const todaySummary = emptyPeriodSummary();
  const last7DaysCore = emptyPeriodSummary();
  const expenseByCategory = {};
  const incomeByCategory = {};
  const byFundingSource = {};
  for (const tx of transactions) {
    accumulatePeriod(allTime, tx);
    if (tx.date === todayIso) {
      accumulatePeriod(todaySummary, tx);
    }
    if (tx.date >= start7d && tx.date <= todayIso) {
      accumulatePeriod(last7DaysCore, tx);
    }
    if (!byFundingSource[tx.funding_source]) {
      byFundingSource[tx.funding_source] = { count: 0, expense: 0, income: 0 };
    }
    byFundingSource[tx.funding_source].count += 1;
    if (tx.type === "Pemasukan") {
      incomeByCategory[tx.category] = (incomeByCategory[tx.category] ?? 0) + tx.amount_idr;
      byFundingSource[tx.funding_source].income += tx.amount_idr;
    } else {
      expenseByCategory[tx.category] = (expenseByCategory[tx.category] ?? 0) + tx.amount_idr;
      byFundingSource[tx.funding_source].expense += tx.amount_idr;
    }
  }
  return {
    has_transactions: transactions.length > 0,
    total_transaction_count: transactions.length,
    today_date: todayIso,
    all_time: allTime,
    today: todaySummary,
    last_7_days: {
      start_date: start7d,
      end_date: todayIso,
      ...last7DaysCore
    },
    expense_by_category: expenseByCategory,
    income_by_category: incomeByCategory,
    by_funding_source: byFundingSource
  };
}
function buildGeminiMultiTurnContents(history, latestUserMessage) {
  const turns = history.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }]
  }));
  turns.push({
    role: "user",
    parts: [{ text: latestUserMessage.trim() }]
  });
  return turns;
}
function deduplicateModelChain(models) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const m of models) {
    const cleaned = m.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}
export {
  buildGeminiMultiTurnContents,
  buildLiveAccountState,
  deduplicateModelChain,
  sanitizeChatHistory,
  subtractDaysIso
};
