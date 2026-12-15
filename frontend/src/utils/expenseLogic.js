import {
  CATEGORY_COLORS,
  CONFIDENCE_LEVELS,
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_SOURCE_COLORS,
  INCOME_CATEGORIES,
  INPUT_SOURCES
} from "../types";
import { translateCategory, translateFundingSource } from "../i18n/translations";
function getTodayIsoDate(now = /* @__PURE__ */ new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function offsetIsoDate(daysAgo, baseDate = /* @__PURE__ */ new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() - daysAgo);
  return getTodayIsoDate(d);
}
function formatIdr(amount) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${isNegative ? "-" : ""}Rp ${formatted}`;
}
function formatSignedIdr(amount, type) {
  if (type === "Pemasukan") {
    return `+${formatIdr(Math.abs(amount))}`;
  }
  if (type === "Pengeluaran") {
    return `-${formatIdr(Math.abs(amount))}`;
  }
  if (amount > 0) return `+${formatIdr(amount)}`;
  if (amount < 0) return `-${formatIdr(Math.abs(amount))}`;
  return formatIdr(0);
}
function formatCompactIdr(amount, language = "id") {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1e6) {
    const raw = (abs / 1e6).toFixed(1).replace(/\.0$/, "");
    if (language === "en") {
      return `${sign}Rp ${raw}M`;
    }
    return `${sign}Rp ${raw.replace(".", ",")} jt`;
  }
  if (abs >= 1e3) {
    const val = Math.round(abs / 1e3);
    return language === "en" ? `${sign}Rp ${val}k` : `${sign}Rp ${val} rb`;
  }
  return formatIdr(amount);
}
function formatDateId(isoDate, language = "id") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, monthStr, dayStr] = match;
  const months = language === "en" ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthIdx = Number(monthStr) - 1;
  const monthName = months[monthIdx] ?? monthStr;
  return `${Number(dayStr)} ${monthName} ${year}`;
}
function formatShortDateId(isoDate, language = "id") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, , monthStr, dayStr] = match;
  const months = language === "en" ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthName = months[Number(monthStr) - 1] ?? monthStr;
  return `${Number(dayStr)} ${monthName}`;
}
function formatDuration(seconds) {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, "0");
  const secs = String(clamped % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}
function getCategoriesForType(type) {
  return type === "Pemasukan" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
function normalizeTransactionType(raw) {
  const lower = (raw ?? "").trim().toLowerCase();
  if (lower === "pemasukan" || lower === "income" || lower.includes("masuk") || lower.includes("gaji") || lower.includes("kiriman")) {
    return "Pemasukan";
  }
  return "Pengeluaran";
}
function normalizeFundingSource(raw, fallback = "Tunai") {
  if (raw && FUNDING_SOURCES.includes(raw)) {
    return raw;
  }
  const lower = (raw ?? "").trim().toLowerCase();
  if (!lower) {
    return fallback;
  }
  if (lower.includes("qris") || lower.includes("ewallet") || lower.includes("e-wallet") || lower.includes("gopay") || lower.includes("ovo") || lower.includes("dana") || lower.includes("shopeepay") || lower.includes("linkaja")) {
    return "QRIS / E-Wallet";
  }
  if (lower.includes("transfer") || lower.includes("bank") || lower.includes("bca") || lower.includes("mandiri") || lower.includes("bri") || lower.includes("bni") || lower.includes("seabank") || lower.includes("jago") || lower.includes("livin")) {
    return "Transfer Bank";
  }
  if (lower.includes("kartu") || lower.includes("debit") || lower.includes("kredit") || lower.includes("card") || lower.includes("visa") || lower.includes("mastercard")) {
    return "Kartu Debit/Kredit";
  }
  if (lower.includes("tunai") || lower.includes("cash")) {
    return "Tunai";
  }
  return fallback;
}
function normalizeCategory(raw, type = "Pengeluaran") {
  if (type === "Pemasukan") {
    if (INCOME_CATEGORIES.includes(raw)) {
      return raw;
    }
    const lower2 = (raw ?? "").toLowerCase();
    if (lower2.includes("gaji") || lower2.includes("freelance") || lower2.includes("proyek") || lower2.includes("fee") || lower2.includes("honor")) {
      return "Gaji & Freelance";
    }
    if (lower2.includes("kirim") || lower2.includes("saku") || lower2.includes("ortu") || lower2.includes("beasiswa") || lower2.includes("hadiah")) {
      return "Kiriman & Uang Saku";
    }
    if (lower2.includes("jual") || lower2.includes("bisnis") || lower2.includes("omzet") || lower2.includes("dagang") || lower2.includes("toko")) {
      return "Penjualan & Bisnis";
    }
    return "Lainnya";
  }
  if (EXPENSE_CATEGORIES.includes(raw)) {
    return raw;
  }
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("makan") || lower.includes("minum") || lower.includes("kopi")) {
    return "Makanan & Minuman";
  }
  if (lower.includes("transport") || lower.includes("parkir") || lower.includes("bensin") || lower.includes("ojek")) {
    return "Transportasi";
  }
  if (lower.includes("belanja") || lower.includes("pasar") || lower.includes("minimarket")) {
    return "Belanja Harian";
  }
  if (lower.includes("tagihan") || lower.includes("listrik") || lower.includes("pulsa") || lower.includes("internet") || lower.includes("admin")) {
    return "Tagihan & Utilitas";
  }
  if (lower.includes("hiburan") || lower.includes("gaya") || lower.includes("nonton")) {
    return "Hiburan & Gaya Hidup";
  }
  return "Produktivitas & Lainnya";
}
function normalizeConfidence(raw) {
  if (raw && CONFIDENCE_LEVELS.includes(raw)) {
    return raw;
  }
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("tinggi") || lower.includes("high")) return "Tinggi";
  if (lower.includes("cek") || lower.includes("low") || lower.includes("rendah")) return "Perlu Cek";
  return "Sedang";
}
function normalizeIsoDate(raw, fallbackToday = getTodayIsoDate()) {
  if (!raw) return fallbackToday;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() === year && parsed.getMonth() + 1 === month && parsed.getDate() === day) {
      return trimmed;
    }
  }
  return fallbackToday;
}
function normalizeInputSource(raw) {
  if (raw && INPUT_SOURCES.includes(raw)) {
    return raw;
  }
  return "Teks";
}
function migrateStoredTransactions(rawList) {
  const today = getTodayIsoDate();
  return rawList.filter((entry) => Boolean(entry && typeof entry === "object")).map((entry, idx) => {
    const type = normalizeTransactionType(typeof entry.type === "string" ? entry.type : void 0);
    const item = typeof entry.item === "string" && entry.item.trim() ? entry.item.trim() : "Transaksi";
    const category = normalizeCategory(typeof entry.category === "string" ? entry.category : "", type);
    const funding_source = normalizeFundingSource(
      typeof entry.funding_source === "string" ? entry.funding_source : void 0
    );
    const amount_idr = Math.max(0, Math.round(Number(entry.amount_idr) || 0));
    const date = normalizeIsoDate(typeof entry.date === "string" ? entry.date : void 0, today);
    const confidence = normalizeConfidence(
      typeof entry.confidence === "string" ? entry.confidence : void 0
    );
    const source = normalizeInputSource(typeof entry.source === "string" ? entry.source : void 0);
    const notes = typeof entry.notes === "string" && entry.notes.trim() ? entry.notes.trim() : void 0;
    const id = typeof entry.id === "string" && entry.id.trim() ? entry.id : `tx_migrated_${Date.now()}_${idx}`;
    const createdAt = typeof entry.createdAt === "string" && entry.createdAt.trim() ? entry.createdAt : (/* @__PURE__ */ new Date()).toISOString();
    return {
      id,
      type,
      item,
      category,
      funding_source,
      amount_idr,
      date,
      confidence,
      source,
      notes,
      createdAt
    };
  });
}
function normalizeExtractedTransactions(rawList, source, todayIso = getTodayIsoDate(), defaultFundingSource = "Tunai") {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  return rawList.filter((item) => item && typeof item.item === "string" && item.item.trim().length > 0).map((raw, index) => {
    const type = normalizeTransactionType(raw.type);
    const amount = Math.max(0, Math.round(Number(raw.amount_idr) || 0));
    const confidence = amount <= 0 ? "Perlu Cek" : normalizeConfidence(raw.confidence);
    const trimmedNotes = typeof raw.notes === "string" ? raw.notes.trim() : "";
    const resolvedDate = raw.has_explicit_date === false ? todayIso : normalizeIsoDate(raw.date, todayIso);
    return {
      id: `tx_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      item: raw.item.trim(),
      category: normalizeCategory(raw.category ?? "", type),
      funding_source: normalizeFundingSource(raw.funding_source, defaultFundingSource),
      amount_idr: amount,
      date: resolvedDate,
      confidence,
      source,
      notes: trimmedNotes || void 0,
      createdAt: nowIso
    };
  });
}
function computeCategoryBreakdown(transactions) {
  const expenses = transactions.filter((tx) => tx.type === "Pengeluaran");
  const total = expenses.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const grouped = /* @__PURE__ */ new Map();
  for (const tx of expenses) {
    const cat = normalizeCategory(tx.category, "Pengeluaran");
    const existing = grouped.get(cat) ?? { amountIdr: 0, count: 0 };
    existing.amountIdr += tx.amount_idr;
    existing.count += 1;
    grouped.set(cat, existing);
  }
  return Array.from(grouped.entries()).map(([category, stats]) => ({
    category,
    amountIdr: stats.amountIdr,
    count: stats.count,
    sharePercent: total > 0 ? Math.round(stats.amountIdr / total * 100) : 0,
    color: CATEGORY_COLORS[category]
  })).sort((a, b) => b.amountIdr - a.amountIdr);
}
function computeKpiMetrics(transactions, todayIso = getTodayIsoDate()) {
  const incomes = transactions.filter((tx) => tx.type === "Pemasukan");
  const expenses = transactions.filter((tx) => tx.type === "Pengeluaran");
  const totalIncomeIdr = incomes.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const totalExpenseIdr = expenses.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const netCashflowIdr = totalIncomeIdr - totalExpenseIdr;
  const todayAmountIdr = expenses.filter((tx) => tx.date === todayIso).reduce((sum, tx) => sum + tx.amount_idr, 0);
  const transactionCount = transactions.length;
  const expenseCount = expenses.length;
  const incomeCount = incomes.length;
  const averageAmountIdr = expenseCount > 0 ? Math.round(totalExpenseIdr / expenseCount) : 0;
  const needsReviewCount = transactions.filter((tx) => tx.confidence === "Perlu Cek").length;
  const breakdown = computeCategoryBreakdown(transactions);
  const top = breakdown[0];
  return {
    totalIncomeIdr,
    totalExpenseIdr,
    netCashflowIdr,
    totalAmountIdr: totalExpenseIdr,
    todayAmountIdr,
    transactionCount,
    incomeCount,
    expenseCount,
    averageAmountIdr,
    topCategory: top ? {
      name: top.category,
      amountIdr: top.amountIdr,
      sharePercent: top.sharePercent
    } : {
      name: null,
      amountIdr: 0,
      sharePercent: 0
    },
    needsReviewCount
  };
}
function computeFundingSourceBreakdown(transactions) {
  const totalCount = transactions.length;
  const totalExpense = transactions.filter((tx) => tx.type === "Pengeluaran").reduce((sum, tx) => sum + tx.amount_idr, 0);
  return FUNDING_SOURCES.map((fundingSource) => {
    const items = transactions.filter((tx) => tx.funding_source === fundingSource);
    const count = items.length;
    const expenseAmountIdr = items.filter((tx) => tx.type === "Pengeluaran").reduce((sum, tx) => sum + tx.amount_idr, 0);
    const incomeAmountIdr = items.filter((tx) => tx.type === "Pemasukan").reduce((sum, tx) => sum + tx.amount_idr, 0);
    const amountIdr = expenseAmountIdr + incomeAmountIdr;
    return {
      fundingSource,
      amountIdr,
      expenseAmountIdr,
      incomeAmountIdr,
      count,
      sharePercent: totalCount > 0 ? Math.round(count / totalCount * 100) : 0,
      expenseSharePercent: totalExpense > 0 ? Math.round(expenseAmountIdr / totalExpense * 100) : 0,
      color: FUNDING_SOURCE_COLORS[fundingSource]
    };
  }).sort((a, b) => b.count - a.count || b.expenseAmountIdr - a.expenseAmountIdr);
}
function filterLast7DaysTransactions(transactions, todayIso = getTodayIsoDate()) {
  const parsedEnd = /* @__PURE__ */ new Date(`${todayIso}T00:00:00`);
  const safeEnd = Number.isNaN(parsedEnd.getTime()) ? /* @__PURE__ */ new Date() : parsedEnd;
  const startDateIso = offsetIsoDate(6, safeEnd);
  const endDateIso = getTodayIsoDate(safeEnd);
  const items = transactions.filter(
    (tx) => tx.date >= startDateIso && tx.date <= endDateIso
  );
  return { items, startDateIso, endDateIso };
}
function computeWeeklySummary(transactions, todayIso = getTodayIsoDate(), language = "id") {
  const { items, startDateIso, endDateIso } = filterLast7DaysTransactions(transactions, todayIso);
  const incomeIdr = items.filter((tx) => tx.type === "Pemasukan").reduce((sum, tx) => sum + tx.amount_idr, 0);
  const expenseIdr = items.filter((tx) => tx.type === "Pengeluaran").reduce((sum, tx) => sum + tx.amount_idr, 0);
  const netCashflowIdr = incomeIdr - expenseIdr;
  const catBreakdown = computeCategoryBreakdown(items);
  const topCat = catBreakdown[0];
  const fundingBreakdown = computeFundingSourceBreakdown(items);
  const topFunding = fundingBreakdown.find((f) => f.count > 0) ?? null;
  let summaryText = "";
  if (items.length === 0) {
    summaryText = language === "en" ? "No transactions recorded in the last 7 days. Add income or expenses from Record Transaction to see your weekly cashflow." : "Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat Transaksi untuk melihat arus kas mingguan.";
  } else if (language === "en") {
    const statusPhrase = netCashflowIdr > 0 ? `your net cashflow is a surplus of ${formatIdr(netCashflowIdr)}` : netCashflowIdr < 0 ? `expenses exceeded income by ${formatIdr(Math.abs(netCashflowIdr))}` : "your income and expenses are evenly balanced";
    const catPhrase = topCat ? ` Top spending category was ${translateCategory(topCat.category, "en")} (${formatIdr(topCat.amountIdr)} \xB7 ${topCat.sharePercent}%).` : "";
    const fundingPhrase = topFunding ? ` Most used funding source was ${translateFundingSource(topFunding.fundingSource, "en")} (${topFunding.count} transactions).` : "";
    summaryText = `Over the last 7 days (${formatShortDateId(startDateIso, "en")}\u2013${formatShortDateId(endDateIso, "en")}), ${statusPhrase}.${catPhrase}${fundingPhrase}`;
  } else {
    const statusPhrase = netCashflowIdr > 0 ? `arus kas Anda surplus ${formatIdr(netCashflowIdr)}` : netCashflowIdr < 0 ? `pengeluaran melebihi pemasukan sebesar ${formatIdr(Math.abs(netCashflowIdr))}` : "pemasukan dan pengeluaran Anda seimbang";
    const catPhrase = topCat ? ` Pos belanja terbesar minggu ini ada di ${topCat.category} (${formatIdr(topCat.amountIdr)} \xB7 ${topCat.sharePercent}%).` : "";
    const fundingPhrase = topFunding ? ` Sumber dana paling sering dipakai adalah ${topFunding.fundingSource} (${topFunding.count} transaksi).` : "";
    summaryText = `Dalam 7 hari terakhir (${formatShortDateId(startDateIso, "id")}\u2013${formatShortDateId(endDateIso, "id")}), ${statusPhrase}.${catPhrase}${fundingPhrase}`;
  }
  return {
    startDateIso,
    endDateIso,
    incomeIdr,
    expenseIdr,
    netCashflowIdr,
    transactionCount: items.length,
    topExpenseCategory: topCat ? { name: topCat.category, amountIdr: topCat.amountIdr, sharePercent: topCat.sharePercent } : { name: null, amountIdr: 0, sharePercent: 0 },
    topFundingSource: topFunding ? {
      name: topFunding.fundingSource,
      count: topFunding.count,
      sharePercent: topFunding.sharePercent
    } : { name: null, count: 0, sharePercent: 0 },
    summaryText
  };
}
function filterTransactions(transactions, filters) {
  const query = filters.search.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (filters.type !== "Semua" && tx.type !== filters.type) {
      return false;
    }
    if (filters.category !== "Semua" && tx.category !== filters.category) {
      return false;
    }
    if (filters.source !== "Semua" && tx.source !== filters.source) {
      return false;
    }
    if (filters.fundingSource !== "Semua" && tx.funding_source !== filters.fundingSource) {
      return false;
    }
    if (filters.onlyNeedsReview && tx.confidence !== "Perlu Cek") {
      return false;
    }
    if (query) {
      const haystack = `${tx.item} ${tx.type} ${tx.category} ${tx.funding_source} ${tx.source} ${tx.notes ?? ""}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}
function escapeCsvField(value) {
  const raw = value === void 0 || value === null ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
function generateTransactionsCsv(transactions) {
  const headers = [
    "Tanggal",
    "Tipe",
    "Item Transaksi",
    "Kategori",
    "Sumber Dana",
    "Nominal (IDR)",
    "Sumber Input",
    "Tingkat Keyakinan",
    "Catatan"
  ];
  const rows = transactions.map((tx) => [
    escapeCsvField(tx.date),
    escapeCsvField(tx.type),
    escapeCsvField(tx.item),
    escapeCsvField(tx.category),
    escapeCsvField(tx.funding_source),
    escapeCsvField(tx.amount_idr),
    escapeCsvField(tx.source),
    escapeCsvField(tx.confidence),
    escapeCsvField(tx.notes ?? "")
  ]);
  return "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}
function buildLocalSummaryInsight(transactions, language = "id") {
  if (transactions.length === 0) {
    return language === "en" ? "No transactions recorded yet. Record a voice note, upload a receipt/QRIS screenshot, or type a quick note to see your automatic overview." : "Belum ada transaksi tercatat. Mulai rekam suara, unggah struk/bukti QRIS, atau ketik catatan singkat untuk melihat ringkasan otomatis.";
  }
  const metrics = computeKpiMetrics(transactions);
  const top = metrics.topCategory;
  if (language === "en") {
    const cashflowClause2 = metrics.netCashflowIdr >= 0 ? `Net cashflow remains positive at +${formatIdr(metrics.netCashflowIdr)}.` : `Expenses currently exceed income by ${formatIdr(Math.abs(metrics.netCashflowIdr))}.`;
    if (!top.name) {
      return `Logged ${metrics.transactionCount} transaction(s) totaling ${formatIdr(metrics.totalIncomeIdr)} in income. ${cashflowClause2}`;
    }
    const reviewSentence2 = metrics.needsReviewCount > 0 ? ` ${metrics.needsReviewCount} item(s) are flagged Needs Review for quick verification.` : "";
    return `Top spending is in ${translateCategory(top.name, "en")} (${top.sharePercent}% of ${formatIdr(metrics.totalExpenseIdr)}). ${cashflowClause2}${reviewSentence2}`;
  }
  const cashflowClause = metrics.netCashflowIdr >= 0 ? `Arus kas bersih masih surplus ${formatIdr(metrics.netCashflowIdr)}.` : `Pengeluaran melampaui pemasukan sebesar ${formatIdr(Math.abs(metrics.netCashflowIdr))}.`;
  if (!top.name) {
    return `Tercatat ${metrics.transactionCount} transaksi dengan total pemasukan ${formatIdr(metrics.totalIncomeIdr)}. ${cashflowClause}`;
  }
  const reviewSentence = metrics.needsReviewCount > 0 ? ` Ada ${metrics.needsReviewCount} item bertanda Perlu Cek yang sebaiknya diverifikasi.` : "";
  return `Pengeluaran terbesar ada di kategori ${top.name} (${top.sharePercent}% dari ${formatIdr(metrics.totalExpenseIdr)}). ${cashflowClause}${reviewSentence}`;
}
function computeDailySpending(transactions, language = "id") {
  const grouped = /* @__PURE__ */ new Map();
  for (const tx of transactions) {
    const current = grouped.get(tx.date) ?? { amountIdr: 0, incomeIdr: 0, count: 0 };
    if (tx.type === "Pemasukan") {
      current.incomeIdr += tx.amount_idr;
    } else {
      current.amountIdr += tx.amount_idr;
    }
    current.count += 1;
    grouped.set(tx.date, current);
  }
  return Array.from(grouped.entries()).sort(([dateA], [dateB]) => dateA.localeCompare(dateB)).map(([date, stats]) => ({
    date,
    label: formatShortDateId(date, language),
    amountIdr: stats.amountIdr,
    incomeIdr: stats.incomeIdr,
    count: stats.count
  }));
}
function computeSourceBreakdown(transactions) {
  const totalCount = transactions.length;
  const totalAmount = transactions.reduce((sum, tx) => sum + tx.amount_idr, 0);
  const sources = ["Suara", "Struk", "Teks"];
  return sources.map((source) => {
    const items = transactions.filter((tx) => tx.source === source);
    const count = items.length;
    const amountIdr = items.reduce((sum, tx) => sum + tx.amount_idr, 0);
    return {
      source,
      amountIdr,
      count,
      sharePercent: totalCount > 0 ? Math.round(count / totalCount * 100) : 0,
      amountSharePercent: totalAmount > 0 ? Math.round(amountIdr / totalAmount * 100) : 0
    };
  });
}
function getGreetingPeriod(hour = (/* @__PURE__ */ new Date()).getHours()) {
  if (hour >= 4 && hour < 11) return "pagi";
  if (hour >= 11 && hour < 15) return "siang";
  if (hour >= 15 && hour < 18) return "sore";
  return "malam";
}
function getIndonesianTimeZoneAbbr(timeZone) {
  const tz = timeZone ?? (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : void 0);
  if (!tz) return null;
  if (tz === "Asia/Jakarta" || tz === "Asia/Pontianak") return "WIB";
  if (tz === "Asia/Makassar") return "WITA";
  if (tz === "Asia/Jayapura") return "WIT";
  return null;
}
function formatRealtimeClockId(now = /* @__PURE__ */ new Date(), timeZone) {
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const tzAbbr = getIndonesianTimeZoneAbbr(timeZone);
  return tzAbbr ? `${hh}:${mm} ${tzAbbr}` : `${hh}:${mm}`;
}
function getRealtimeGreetingState(now = /* @__PURE__ */ new Date(), timeZone, language = "id") {
  const dateIso = getTodayIsoDate(now);
  const hour = now.getHours();
  const minute = now.getMinutes();
  return {
    dateIso,
    dateLabel: formatDateId(dateIso, language),
    timeLabel: formatRealtimeClockId(now, timeZone),
    hour,
    minute,
    period: getGreetingPeriod(hour)
  };
}
function getIndonesianGreeting(hour = (/* @__PURE__ */ new Date()).getHours()) {
  const period = getGreetingPeriod(hour);
  if (period === "pagi") return "Selamat Pagi";
  if (period === "siang") return "Selamat Siang";
  if (period === "sore") return "Selamat Sore";
  return "Selamat Malam";
}
function resolveUserDisplayName(username, email) {
  const cleanedUsername = (username ?? "").trim();
  if (cleanedUsername) {
    return cleanedUsername;
  }
  const local = (email ?? "").split("@")[0]?.trim() || "";
  if (!local) return "Pengguna";
  const firstSegment = local.split(/[._-]+/).filter(Boolean)[0] || local;
  return firstSegment.charAt(0).toUpperCase() + firstSegment.slice(1);
}
function getDynamicIndonesianGreeting(displayName, hour = (/* @__PURE__ */ new Date()).getHours(), randomSeed = Math.random(), language = "id") {
  const safeName = displayName.trim() || (language === "en" ? "there" : "Pengguna");
  const period = getGreetingPeriod(hour);
  let templates;
  if (language === "en") {
    if (period === "pagi") {
      templates = [
        `Good morning, ${safeName}`,
        `Fresh start today, ${safeName}`,
        `Bright morning ahead, ${safeName}`,
        `Ready for the day, ${safeName}?`
      ];
    } else if (period === "siang") {
      templates = [
        `Good afternoon, ${safeName}`,
        `Hope your day is going smoothly, ${safeName}`,
        `Logged your lunch yet, ${safeName}?`,
        `Great day to stay on track, ${safeName}`
      ];
    } else if (period === "sore") {
      templates = [
        `Good afternoon, ${safeName}`,
        `Winding down the afternoon, ${safeName}`,
        `Time for a quick afternoon recap, ${safeName}`,
        `Enjoy your evening ahead, ${safeName}`
      ];
    } else {
      templates = [
        `Good evening, ${safeName}`,
        `Calm evening, ${safeName}`,
        `Let's wrap up the day neatly, ${safeName}`,
        `Time for tonight's quick recap, ${safeName}`
      ];
    }
  } else if (period === "pagi") {
    templates = [
      `Selamat pagi, ${safeName}`,
      `Hari yang cerah, ${safeName}`,
      `Awali pagi dengan tenang, ${safeName}`,
      `Semangat pagi, ${safeName}`
    ];
  } else if (period === "siang") {
    templates = [
      `Selamat siang, ${safeName}`,
      `Hari yang cerah, ${safeName}`,
      `Semangat siang, ${safeName}`,
      `Sudah catat makan siang, ${safeName}?`
    ];
  } else if (period === "sore") {
    templates = [
      `Selamat sore, ${safeName}`,
      `Sore yang santai, ${safeName}`,
      `Waktunya rekap jajan sore, ${safeName}`,
      `Nikmati sore hari, ${safeName}`
    ];
  } else {
    templates = [
      `Selamat malam, ${safeName}`,
      `Malam yang tenang, ${safeName}`,
      `Yuk tutup hari dengan rapi, ${safeName}`,
      `Waktunya rekap malam ini, ${safeName}`
    ];
  }
  const clampedSeed = Number.isFinite(randomSeed) ? Math.min(0.999999, Math.max(0, randomSeed)) : 0;
  const idx = Math.floor(clampedSeed * templates.length);
  return templates[idx] ?? templates[0];
}
function buildDetailedFinancialObservations(transactions, language = "id") {
  if (transactions.length === 0) {
    return [
      language === "en" ? "No transaction data to analyze yet. Add your first record from Record Transaction." : "Belum ada data transaksi untuk dianalisis. Tambahkan catatan pertama lewat menu Catat Transaksi."
    ];
  }
  const metrics = computeKpiMetrics(transactions);
  const fundingStats = computeFundingSourceBreakdown(transactions);
  const daily = computeDailySpending(transactions, language);
  const observations = [];
  if (metrics.topCategory.name) {
    observations.push(
      language === "en" ? `Largest spending category is ${translateCategory(metrics.topCategory.name, "en")} at ${formatIdr(metrics.topCategory.amountIdr)} (${metrics.topCategory.sharePercent}% of total expenses).` : `Pos belanja terbesar adalah ${metrics.topCategory.name} sebesar ${formatIdr(metrics.topCategory.amountIdr)} (${metrics.topCategory.sharePercent}% dari total pengeluaran).`
    );
  }
  const topFunding = fundingStats.find((f) => f.count > 0);
  if (topFunding) {
    observations.push(
      language === "en" ? `Most frequently used funding source is ${translateFundingSource(topFunding.fundingSource, "en")} (${topFunding.count} transactions \xB7 ${topFunding.sharePercent}%).` : `Sumber dana paling sering digunakan adalah ${topFunding.fundingSource} (${topFunding.count} transaksi \xB7 ${topFunding.sharePercent}%).`
    );
  }
  const expenseDays = daily.filter((d) => d.amountIdr > 0);
  if (expenseDays.length > 0) {
    const peakDay = [...expenseDays].sort((a, b) => b.amountIdr - a.amountIdr)[0];
    observations.push(
      language === "en" ? `Highest single-day spending occurred on ${formatDateId(peakDay.date, "en")} at ${formatIdr(peakDay.amountIdr)}.` : `Pengeluaran harian tertinggi terjadi pada ${formatDateId(peakDay.date, "id")} sebesar ${formatIdr(peakDay.amountIdr)}.`
    );
  }
  if (metrics.totalIncomeIdr > 0) {
    const ratio = Math.round(metrics.totalExpenseIdr / metrics.totalIncomeIdr * 100);
    observations.push(
      language === "en" ? `Your expense-to-income ratio stands at ${ratio}% (net cashflow ${formatSignedIdr(metrics.netCashflowIdr)}).` : `Rasio pengeluaran terhadap pemasukan saat ini berada di angka ${ratio}% (arus kas bersih ${formatSignedIdr(metrics.netCashflowIdr)}).`
    );
  }
  return observations;
}
export {
  buildDetailedFinancialObservations,
  buildLocalSummaryInsight,
  computeCategoryBreakdown,
  computeDailySpending,
  computeFundingSourceBreakdown,
  computeKpiMetrics,
  computeSourceBreakdown,
  computeWeeklySummary,
  filterLast7DaysTransactions,
  filterTransactions,
  formatCompactIdr,
  formatDateId,
  formatDuration,
  formatIdr,
  formatRealtimeClockId,
  formatShortDateId,
  formatSignedIdr,
  generateTransactionsCsv,
  getCategoriesForType,
  getDynamicIndonesianGreeting,
  getGreetingPeriod,
  getIndonesianGreeting,
  getIndonesianTimeZoneAbbr,
  getRealtimeGreetingState,
  getTodayIsoDate,
  migrateStoredTransactions,
  normalizeCategory,
  normalizeConfidence,
  normalizeExtractedTransactions,
  normalizeFundingSource,
  normalizeInputSource,
  normalizeIsoDate,
  normalizeTransactionType,
  offsetIsoDate,
  resolveUserDisplayName
};
