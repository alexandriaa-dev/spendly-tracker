export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatTxInput {
  type: 'Pengeluaran' | 'Pemasukan';
  item: string;
  category: string;
  funding_source: string;
  amount_idr: number;
  date: string;
  source?: string;
  confidence?: string;
}

export interface PeriodSummary {
  income_idr: number;
  expense_idr: number;
  net_cashflow_idr: number;
  income_count: number;
  expense_count: number;
  transaction_count: number;
}

export interface LiveAccountState {
  has_transactions: boolean;
  total_transaction_count: number;
  today_date: string;
  all_time: PeriodSummary;
  today: PeriodSummary;
  last_7_days: PeriodSummary & {
    start_date: string;
    end_date: string;
  };
  expense_by_category: Record<string, number>;
  income_by_category: Record<string, number>;
  by_funding_source: Record<string, { count: number; expense: number; income: number }>;
}

export interface GeminiTurnContent {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export function subtractDaysIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() - days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeChatHistory(rawHistory: unknown, maxMessages = 12): ChatHistoryItem[] {
  if (!Array.isArray(rawHistory)) return [];
  const normalized: ChatHistoryItem[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    if (obj.failed === true) continue;
    const role =
      obj.role === 'assistant' || obj.role === 'model'
        ? 'assistant'
        : obj.role === 'user'
          ? 'user'
          : null;
    if (!role) continue;
    const content = typeof obj.content === 'string' ? obj.content.trim() : '';
    if (!content) continue;
    const turn: ChatHistoryItem = {
      role,
      content: content.slice(0, 2000),
    };
    if (normalized.length === 0) {
      if (role === 'user') {
        normalized.push(turn);
      }
    } else if (normalized[normalized.length - 1].role === role) {
      // Replace consecutive same-role turns so user/assistant strictly alternate
      normalized[normalized.length - 1] = turn;
    } else {
      normalized.push(turn);
    }
  }

  // Drop trailing unpaired user turn because the new user question will be appended next
  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  const limit = Math.max(0, Math.floor(maxMessages));
  if (limit === 0) return [];
  let sliced = normalized.slice(-limit);
  if (sliced.length > 0 && sliced[0].role === 'assistant') {
    sliced = sliced.slice(1);
  }
  return sliced;
}

export function buildValidHistoryFromMessages(
  messages: ReadonlyArray<{ role: 'user' | 'assistant'; content: string; failed?: boolean }>,
  maxMessages = 12
): ChatHistoryItem[] {
  return sanitizeChatHistory(messages, maxMessages);
}

function emptyPeriodSummary(): PeriodSummary {
  return {
    income_idr: 0,
    expense_idr: 0,
    net_cashflow_idr: 0,
    income_count: 0,
    expense_count: 0,
    transaction_count: 0,
  };
}

function accumulatePeriod(target: PeriodSummary, tx: ChatTxInput) {
  target.transaction_count += 1;
  if (tx.type === 'Pemasukan') {
    target.income_idr += tx.amount_idr;
    target.income_count += 1;
  } else {
    target.expense_idr += tx.amount_idr;
    target.expense_count += 1;
  }
  target.net_cashflow_idr = target.income_idr - target.expense_idr;
}

export function buildLiveAccountState(
  transactions: ChatTxInput[],
  todayIso: string
): LiveAccountState {
  const start7d = subtractDaysIso(todayIso, 6);
  const allTime = emptyPeriodSummary();
  const todaySummary = emptyPeriodSummary();
  const last7DaysCore = emptyPeriodSummary();

  const expenseByCategory: Record<string, number> = {};
  const incomeByCategory: Record<string, number> = {};
  const byFundingSource: Record<string, { count: number; expense: number; income: number }> = {};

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

    if (tx.type === 'Pemasukan') {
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
      ...last7DaysCore,
    },
    expense_by_category: expenseByCategory,
    income_by_category: incomeByCategory,
    by_funding_source: byFundingSource,
  };
}

export function buildGeminiMultiTurnContents(
  history: ChatHistoryItem[],
  latestUserMessage: string
): GeminiTurnContent[] {
  const turns: GeminiTurnContent[] = history.map((item) => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: item.content }],
  }));
  turns.push({
    role: 'user',
    parts: [{ text: latestUserMessage.trim() }],
  });
  return turns;
}

export function deduplicateModelChain(models: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const m of models) {
    const cleaned = m.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}
