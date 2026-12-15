import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildGeminiMultiTurnContents,
  buildLiveAccountState,
  deduplicateModelChain,
  sanitizeChatHistory,
} from './src/utils/chatContext';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const portFlagIndex = process.argv.indexOf('--port');
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const cliPort = Number(process.argv[portFlagIndex + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0) {
      return cliPort;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0) {
    return envPort;
  }
  return 3000;
}

const PORT = resolvePort();
const PRIMARY_MODEL =
  (process.env.GEMINI_MODEL || 'gemini-3-flash-preview').trim() || 'gemini-3-flash-preview';
const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3.5-flash-lite'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = ['Pengeluaran', 'Pemasukan'];

const ALLOWED_EXPENSE_CATEGORIES = [
  'Makanan & Minuman',
  'Transportasi',
  'Belanja Harian',
  'Tagihan & Utilitas',
  'Hiburan & Gaya Hidup',
  'Produktivitas & Lainnya',
];

const ALLOWED_INCOME_CATEGORIES = [
  'Gaji & Freelance',
  'Kiriman & Uang Saku',
  'Penjualan & Bisnis',
  'Lainnya',
];

const ALLOWED_CATEGORIES = [
  ...ALLOWED_EXPENSE_CATEGORIES,
  ...ALLOWED_INCOME_CATEGORIES,
];

const ALLOWED_FUNDING_SOURCES = [
  'Tunai',
  'QRIS / E-Wallet',
  'Transfer Bank',
  'Kartu Debit/Kredit',
];

const ALLOWED_CONFIDENCE = ['Tinggi', 'Sedang', 'Perlu Cek'];

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'video/webm',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIdrServer(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const abs = Math.abs(rounded);
  const formatted = `Rp ${new Intl.NumberFormat('id-ID').format(abs)}`;
  return rounded < 0 ? `-${formatted}` : formatted;
}

function resolveDefaultFundingSource(raw: unknown): string {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  if (ALLOWED_FUNDING_SOURCES.includes(cleaned)) {
    return cleaned;
  }
  return 'Tunai';
}

function resolveLanguage(raw: unknown): 'id' | 'en' {
  return typeof raw === 'string' && raw.trim().toLowerCase() === 'en' ? 'en' : 'id';
}

const SPENDLY_SYSTEM_GUIDE = [
  'PANDUAN FITUR & NAVIGASI APLIKASI SPENDLY (Gunakan untuk menjawab pertanyaan cara pakai atau informasi sistem):',
  '- Spendly adalah aplikasi pencatat keuangan harian pribadi yang menyimpan transaksi secara privat per akun menggunakan Supabase Auth dan Supabase PostgreSQL dengan Row Level Security (RLS), sehingga catatan setiap pengguna terisolasi dan hanya bisa diakses oleh pemilik akun.',
  '- Menu navigasi utama terdiri dari 4 halaman: Beranda, Catat Transaksi, Riwayat Transaksi, dan Analitik & Ringkasan.',
  '- Cara mencatat transaksi (halaman Catat Transaksi): tersedia 3 mode pencatatan yaitu Rekam Suara (rekam langsung lewat mikrofon atau unggah file audio), Foto Struk / Bukti Bayar (unggah atau foto struk kertas maupun screenshot QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, dan m-banking), serta Catatan Cepat (ketik bebas, bisa mencatat pemasukan dan pengeluaran sekaligus).',
  '- Tanggal otomatis: jika input tidak menyebutkan atau menampilkan tanggal secara eksplisit, Spendly otomatis menyetel tanggal transaksi ke hari ini sesuai zona waktu perangkat kamu.',
  "- Cara mengedit atau memverifikasi transaksi: buka halaman Riwayat Transaksi atau panel hasil di Catat Transaksi, klik tombol Edit atau Periksa pada baris transaksi untuk mengubah tipe (Pengeluaran/Pemasukan), item, nominal, tanggal, kategori, atau sumber dana secara langsung. Item yang kurang jelas ditandai 'Perlu Cek' dan akan menjadi 'Tinggi' setelah disimpan.",
  "- Ekspor data: buka halaman Riwayat Transaksi lalu klik tombol 'Export CSV' untuk mengunduh seluruh catatan transaksi kamu dalam format CSV yang rapi di Excel.",
  '- Pengaturan & Akun: klik kartu Profil (avatar & nama/email) di bagian bawah bilah samping desktop atau ikon avatar inisial di pojok kanan atas pada tampilan seluler. Di sana kamu bisa mengubah Username, mengubah Kata Sandi, memilih Bahasa (Bahasa Indonesia / English), memilih Tema (Terang / Gelap), memilih Sumber Dana Default, mengatur preferensi konfirmasi sebelum menghapus transaksi dan tampilan ringkasan 7 hari di Beranda, serta membuka ulang Panduan Interaktif.',
  '- Keluar (Logout): tombol Keluar tersedia di bagian bawah bilah samping desktop dan di header atas pada tampilan seluler.',
].join('\n');

const SPENDLY_SYSTEM_GUIDE_EN = [
  'SPENDLY APP FEATURES & NAVIGATION GUIDE (Use this to answer how-to or system questions):',
  "- Spendly is a personal daily finance tracker that keeps transactions private per account via Supabase Auth and Supabase PostgreSQL with Row Level Security (RLS), ensuring each user's records are isolated and accessible only by the account owner.",
  '- The main navigation has 4 pages: Dashboard, Record Transaction, Transaction History, and Analytics & Summary.',
  '- Recording transactions (Record Transaction page): 3 input modes are available — Voice Note (record via microphone or upload audio), Receipt / Payment Proof (upload/snap paper receipts or QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, and mobile banking screenshots), and Quick Text (type casual notes with both income and expenses in one message).',
  "- Automatic dates: if an input does not mention or display an explicit date, Spendly automatically sets the transaction date to today in the user's local timezone.",
  "- Editing or verifying transactions: open Transaction History or the recent results panel on Record Transaction, click Edit or Review on a row to update type (Expense/Income), item, amount, date, category, or funding source inline. Unclear items are marked 'Needs Review' and become 'High' once saved.",
  "- Export data: open Transaction History and click 'Export CSV' to download all recorded transactions in spreadsheet-ready CSV format.",
  "- Account & Settings: click the Profile card at the bottom of the desktop sidebar or the initials avatar at the top right on mobile. There users can update their Username, change Password, switch Language (Bahasa Indonesia / English), switch Theme (Light / Dark), set a Default Funding Source, toggle delete confirmation and the 7-day summary on Dashboard, or click 'Replay Interactive Guide'.",
  '- Sign Out: available at the bottom of the desktop sidebar and in the top header on mobile.',
].join('\n');

function buildSystemInstruction(
  todayIso: string,
  defaultFundingSource = 'Tunai',
  language: 'id' | 'en' = 'id'
): string {
  const safeDefaultFunding = resolveDefaultFundingSource(defaultFundingSource);
  const summaryLanguageRule =
    language === 'en'
      ? '- Write `summary_insight` (1-2 sentences) and any optional `notes` in natural, clear, concise English without using the word "AI". Keep JSON enum values (`type`, `category`, `funding_source`, `confidence`) strictly in their exact required schema strings.'
      : '- Isi `summary_insight` dengan 1-2 kalimat bahasa Indonesia natural, tenang, dan informatif tanpa menyebut kata "AI". Tulis `notes` opsional dalam bahasa Indonesia singkat.';
  return [
    'Kamu adalah sistem pencatat keuangan harian pribadi bernama Spendly khusus untuk pengguna di Indonesia (memahami input bahasa Indonesia maupun bahasa Inggris).',
    `Tanggal hari ini adalah ${todayIso}.`,
    'ATURAN TANGGAL KETAT (WAJIB DIPATUHI):',
    `- Jika teks, rekaman suara, atau foto struk/bukti bayar TIDAK menyebutkan atau menampilkan tanggal transaksi secara eksplisit (termasuk ucapan seperti "tadi", "barusan", "just now", atau tanpa keterangan hari), kamu WAJIB mengisi has_explicit_date = false dan date = "${todayIso}". JANGAN PERNAH menebak, mengarang, atau memakai tahun/tanggal lain.`,
    `- Isi has_explicit_date = true HANYA jika tanggal spesifik (misal "10 Des", "12/04/2026") atau waktu relatif lampau (misal "kemarin", "yesterday", "2 hari lalu", "2 days ago") benar-benar disebutkan secara eksplisit atau tercetak jelas di struk/screenshot; jika relatif, hitung mundur secara akurat dari ${todayIso}.`,
    'Tugasmu: Ekstrak SEMUA transaksi (baik Pengeluaran maupun Pemasukan) dari input (rekaman suara, foto struk kertas, screenshot bukti bayar digital, atau catatan teks bebas) menjadi daftar objek JSON terstruktur.',
    '',
    'ATURAN TIPE TRANSAKSI (`type`):',
    '- WAJIB salah satu dari: "Pengeluaran" atau "Pemasukan".',
    '- Pengguna dapat menyebutkan pemasukan dan pengeluaran sekaligus dalam satu kalimat/audio (contoh: "Dapat kiriman 500rb, terus beli ayam geprek 18rb dan parkir 2rb" -> 1 baris Pemasukan dan 2 baris Pengeluaran).',
    '- Tanda pemasukan: gaji, salary, honor, freelance, transfer masuk, kiriman, uang saku, cashback/refund besar, omzet, penjualan, hasil bisnis, bonus.',
    '- Untuk `type = "Pengeluaran"`, pilih kategori dari: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
    '- Untuk `type = "Pemasukan"`, pilih kategori dari: "Gaji & Freelance", "Kiriman & Uang Saku", "Penjualan & Bisnis", "Lainnya".',
    '',
    'ATURAN SUMBER DANA (`funding_source`):',
    '- WAJIB salah satu dari: "Tunai", "QRIS / E-Wallet", "Transfer Bank", "Kartu Debit/Kredit".',
    '- Inferensi otomatis dari konteks: cash/tunai/parkir/warung tanpa disebut e-wallet -> "Tunai"; QRIS/GoPay/OVO/DANA/ShopeePay/LinkAja -> "QRIS / E-Wallet"; transfer/BCA/Mandiri/BRI/BNI/SeaBank/Jago/BI-FAST/m-banking/VA -> "Transfer Bank"; kartu debit/kredit/card/gesek/EDC/Visa/Mastercard -> "Kartu Debit/Kredit".',
    `- Jika tidak disebutkan dan tidak ada petunjuk metode pembayaran, default ke "${safeDefaultFunding}".`,
    '',
    'PAHAMI SLANG HARGA INDONESIA:',
    '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
    '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000, "cepek" = 100 atau 100000 sesuai konteks',
    '- "jt", "juta", "m" = x1.000.000, "setengah juta" = 500000',
    '- Pecah beberapa transaksi dalam satu kalimat menjadi item terpisah.',
    '',
    'ATURAN FOTO STRUK KERTAS & SCREENSHOT BUKTI BAYAR DIGITAL (QRIS, E-WALLET, M-BANKING):',
    '- Jika gambar adalah struk retail/restoran (termasuk struk termal kusut, pudar, agak gelap, atau terlipat): ekstrak item utama atau total belanja secara hati-hati tanpa menghitung ganda subtotal dan grand total. Jika ada angka/baris meragukan, jangan menebak asal—tandai confidence "Perlu Cek" dan tulis bagian mana yang perlu dicek di `notes`.',
    '- Jika gambar adalah screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking): deteksi nama merchant atau penerima, tanggal transaksi, tipe transaksi (Pengeluaran atau Pemasukan jika transfer masuk), dan metode pembayaran (`funding_source`).',
    '- Jika ada biaya admin / biaya transfer / biaya layanan yang tertera terpisah (misal Rp 2.500 atau Rp 6.500): pisahkan menjadi baris transaksi sendiri (atau catat rincian biaya admin pada `notes` jika nominalnya menyatu dan tidak mungkin dipisah) agar total tidak terhitung ganda.',
    '',
    'ATURAN REKAMAN SUARA BISING & KOREKSI DIRI:',
    '- Fokus pada suara pembicara utama dan abaikan obrolan latar atau kebisingan sekitar.',
    '- Tangani ucapan ragu-ragu atau koreksi diri secara akurat (contoh: "eh bukan 20 ribu, maksudnya 25 ribu" -> gunakan nominal akhir 25000).',
    '- Jika nominal samar atau tidak terdengar jelas, jangan menebak asal—setel confidence ke "Perlu Cek" dan jelaskan alasannya di `notes`.',
    '',
    'ATURAN OUTPUT & KEYAKINAN:',
    '- Nominal `amount_idr` harus bilangan bulat positif dalam Rupiah (tanpa titik, koma, atau simbol Rp).',
    '- `confidence` WAJIB salah satu dari "Tinggi", "Sedang", atau "Perlu Cek".',
    summaryLanguageRule,
  ].join('\n');
}

const EXPENSE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transactions: {
      type: Type.ARRAY,
      description: 'Daftar transaksi pengeluaran dan/atau pemasukan yang berhasil diekstrak.',
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ALLOWED_TYPES,
            description: 'Jenis transaksi: Pengeluaran atau Pemasukan.',
          },
          item: {
            type: Type.STRING,
            description: 'Nama item, merchant, atau deskripsi transaksi singkat dalam bahasa Indonesia.',
          },
          category: {
            type: Type.STRING,
            enum: ALLOWED_CATEGORIES,
            description: 'Kategori transaksi sesuai tipenya.',
          },
          funding_source: {
            type: Type.STRING,
            enum: ALLOWED_FUNDING_SOURCES,
            description: 'Sumber dana atau metode pembayaran transaksi.',
          },
          amount_idr: {
            type: Type.INTEGER,
            description: 'Nominal transaksi dalam Rupiah (bilangan bulat positif).',
          },
          date: {
            type: Type.STRING,
            description: 'Tanggal transaksi format YYYY-MM-DD. WAJIB sama dengan tanggal hari ini jika tidak ada tanggal eksplisit di input.',
          },
          has_explicit_date: {
            type: Type.BOOLEAN,
            description: 'True HANYA jika tanggal atau waktu relatif lampau benar-benar disebutkan di teks/audio atau tercetak di struk; false jika tidak ada tanggal di input.',
          },
          confidence: {
            type: Type.STRING,
            enum: ALLOWED_CONFIDENCE,
            description: 'Tingkat keyakinan ekstraksi.',
          },
          notes: {
            type: Type.STRING,
            description: 'Catatan verifikasi singkat opsional (misal rincian biaya admin atau bagian buram).',
          },
        },
        required: [
          'type',
          'item',
          'category',
          'funding_source',
          'amount_idr',
          'date',
          'has_explicit_date',
          'confidence',
        ],
      },
    },
    summary_insight: {
      type: Type.STRING,
      description: 'Ringkasan 1-2 kalimat bahasa Indonesia mengenai transaksi yang baru dicatat.',
    },
  },
  required: ['transactions', 'summary_insight'],
};

interface SanitizedTxRecord {
  type: 'Pengeluaran' | 'Pemasukan';
  item: string;
  category: string;
  funding_source: string;
  amount_idr: number;
  date: string;
  source: string;
  confidence: string;
}

function sanitizeClientTransactions(rawList: unknown): SanitizedTxRecord[] {
  if (!Array.isArray(rawList)) return [];
  const result: SanitizedTxRecord[] = [];
  for (const raw of rawList.slice(0, 200)) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const rawType = typeof obj.type === 'string' ? obj.type.trim() : 'Pengeluaran';
    const type: 'Pengeluaran' | 'Pemasukan' =
      rawType === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran';
    const item =
      typeof obj.item === 'string' && obj.item.trim()
        ? obj.item.trim().slice(0, 120)
        : 'Transaksi';
    const category =
      typeof obj.category === 'string' && ALLOWED_CATEGORIES.includes(obj.category.trim())
        ? obj.category.trim()
        : type === 'Pemasukan'
          ? 'Lainnya'
          : 'Produktivitas & Lainnya';
    const fundingSource =
      typeof obj.funding_source === 'string' &&
      ALLOWED_FUNDING_SOURCES.includes(obj.funding_source.trim())
        ? obj.funding_source.trim()
        : 'Tunai';
    const rawAmount = Number(obj.amount_idr);
    const amountIdr = Number.isFinite(rawAmount) ? Math.max(0, Math.round(rawAmount)) : 0;
    const dateStr =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
        ? obj.date.trim()
        : getTodayIso();
    const source =
      typeof obj.source === 'string' && ['Suara', 'Struk', 'Teks'].includes(obj.source.trim())
        ? obj.source.trim()
        : 'Teks';
    const confidence =
      typeof obj.confidence === 'string' && ALLOWED_CONFIDENCE.includes(obj.confidence.trim())
        ? obj.confidence.trim()
        : 'Tinggi';

    result.push({
      type,
      item,
      category,
      funding_source: fundingSource,
      amount_idr: amountIdr,
      date: dateStr,
      source,
      confidence,
    });
  }
  return result;
}

function buildServerAggregates(transactions: SanitizedTxRecord[]) {
  let totalIncome = 0;
  let totalExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const expenseByCategory: Record<string, number> = {};
  const incomeByCategory: Record<string, number> = {};
  const byFundingSource: Record<string, { count: number; expense: number; income: number }> = {};

  for (const tx of transactions) {
    if (!byFundingSource[tx.funding_source]) {
      byFundingSource[tx.funding_source] = { count: 0, expense: 0, income: 0 };
    }
    byFundingSource[tx.funding_source].count += 1;

    if (tx.type === 'Pemasukan') {
      totalIncome += tx.amount_idr;
      incomeCount += 1;
      incomeByCategory[tx.category] = (incomeByCategory[tx.category] ?? 0) + tx.amount_idr;
      byFundingSource[tx.funding_source].income += tx.amount_idr;
    } else {
      totalExpense += tx.amount_idr;
      expenseCount += 1;
      expenseByCategory[tx.category] = (expenseByCategory[tx.category] ?? 0) + tx.amount_idr;
      byFundingSource[tx.funding_source].expense += tx.amount_idr;
    }
  }

  return {
    total_transactions: transactions.length,
    total_income_idr: totalIncome,
    total_expense_idr: totalExpense,
    net_cashflow_idr: totalIncome - totalExpense,
    income_count: incomeCount,
    expense_count: expenseCount,
    expense_by_category: expenseByCategory,
    income_by_category: incomeByCategory,
    by_funding_source: byFundingSource,
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafely(rawText: string | undefined): {
  transactions: unknown[];
  summary_insight: string;
} {
  if (!rawText || !rawText.trim()) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
    throw new Error('INVALID_JSON_STRUCTURE');
  }
  return {
    transactions: parsed.transactions,
    summary_insight:
      typeof parsed.summary_insight === 'string' && parsed.summary_insight.trim()
        ? parsed.summary_insight.trim()
        : 'Transaksi berhasil dicatat dan disimpan.',
  };
}

function isValidIsoCalendarDate(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() + 1 === month &&
    dt.getDate() === day
  );
}

function enforceDefaultDates(transactions: unknown[], todayIso: string): unknown[] {
  return transactions.map((entry) => {
    if (!entry || typeof entry !== 'object') return entry;
    const obj = entry as Record<string, unknown>;
    const hasExplicitDate = obj.has_explicit_date === true;
    const validDate = isValidIsoCalendarDate(obj.date) ? obj.date.trim() : null;
    return {
      ...obj,
      has_explicit_date: hasExplicitDate,
      date: hasExplicitDate && validDate ? validDate : todayIso,
    };
  });
}

interface ReasoningOptions {
  temperature?: number;
  thinkingBudget?: number;
}

function buildModelConfigForGemini(
  model: string,
  baseConfig: Record<string, unknown>,
  options: ReasoningOptions,
  includeThinking: boolean
): Record<string, unknown> {
  const nextConfig: Record<string, unknown> = { ...baseConfig };
  const isGemini4 = model.toLowerCase().startsWith('gemini-4');

  if (isGemini4) {
    // Gemini 4 models reject temperature and thinkingBudget; use ThinkingLevel.MEDIUM instead
    delete nextConfig.temperature;
    if (includeThinking && options.thinkingBudget && options.thinkingBudget > 0) {
      nextConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
    }
  } else {
    if (typeof options.temperature === 'number') {
      nextConfig.temperature = options.temperature;
    }
    if (includeThinking && typeof options.thinkingBudget === 'number' && options.thinkingBudget > 0) {
      nextConfig.thinkingConfig = { thinkingBudget: options.thinkingBudget };
    }
  }

  return nextConfig;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: unknown,
  baseConfig: Record<string, unknown>,
  options: ReasoningOptions = { temperature: 0.2, thinkingBudget: 0 }
) {
  const modelsToTry = deduplicateModelChain([PRIMARY_MODEL, ...FALLBACK_MODELS]);
  let lastError: unknown;

  for (let modelIdx = 0; modelIdx < modelsToTry.length; modelIdx += 1) {
    const model = modelsToTry[modelIdx];
    const maxAttempts = modelIdx === 0 ? 2 : 1;
    const useThinking =
      modelIdx === 0 && typeof options.thinkingBudget === 'number' && options.thinkingBudget > 0;
    const thinkingModes = useThinking ? [true, false] : [false];

    for (const includeThinking of thinkingModes) {
      let shouldMoveToNextModel = false;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const modelConfig = buildModelConfigForGemini(
            model,
            baseConfig,
            includeThinking ? options : { ...options, thinkingBudget: 0 },
            includeThinking
          );
          return await ai.models.generateContent({
            model,
            contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
            config: modelConfig as Parameters<typeof ai.models.generateContent>[0]['config'],
          });
        } catch (err) {
          lastError = err;
          const rawMsg = err instanceof Error ? err.message : String(err);
          console.error(
            `[Spendly Gemini Error] model=${model} includeThinking=${includeThinking} attempt=${attempt + 1}/${maxAttempts}: ${rawMsg}`
          );
          const msg = rawMsg.toLowerCase();
          const isUnsupportedParamError =
            includeThinking &&
            (msg.includes('thinking') ||
              msg.includes('budget') ||
              msg.includes('level') ||
              msg.includes('unknown name') ||
              msg.includes('invalid_argument') ||
              msg.includes('not supported') ||
              msg.includes('400'));
          const isRateLimit =
            msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota');
          const isBusy =
            msg.includes('503') ||
            msg.includes('unavailable') ||
            msg.includes('high demand') ||
            msg.includes('overloaded');
          const isModelUnavailable = msg.includes('404') || msg.includes('not_found');

          if (isUnsupportedParamError) {
            break; // retry same model without thinkingConfig
          }
          if (isModelUnavailable || isRateLimit) {
            shouldMoveToNextModel = true;
            break;
          }
          if (isBusy && attempt < maxAttempts - 1) {
            await new Promise((resolve) => setTimeout(resolve, 400));
            continue;
          }
          if (isBusy) {
            shouldMoveToNextModel = true;
            break;
          }
          throw err;
        }
      }
      if (shouldMoveToNextModel) {
        break;
      }
    }
  }

  throw lastError;
}

async function generateExpenseJson(
  ai: GoogleGenAI,
  contents: unknown,
  todayIso: string,
  defaultFundingSource = 'Tunai',
  language: 'id' | 'en' = 'id'
) {
  return generateWithFallback(
    ai,
    contents,
    {
      systemInstruction: buildSystemInstruction(todayIso, defaultFundingSource, language),
      responseMimeType: 'application/json',
      responseSchema: EXPENSE_RESPONSE_SCHEMA,
    },
    { temperature: 0.15, thinkingBudget: 0 }
  );
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();
  console.error('[Spendly Gemini Error]', rawMessage);

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Batas permintaan Gemini API sedang penuh (429). Tunggu beberapa detik lalu coba kembali.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message:
        'Layanan Gemini sedang sibuk sementara (503). Silakan coba kirim ulang beberapa detik lagi.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Kunci Gemini API pada server tidak valid atau tidak memiliki izin. Periksa konfigurasi GEMINI_API_KEY di Settings > Secrets.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 502,
      message:
        'Model Gemini yang diminta tidak tersedia (404). Silakan muat ulang halaman dan coba lagi.',
    };
  }
  if (rawMessage === 'EMPTY_MODEL_RESPONSE' || rawMessage === 'INVALID_JSON_STRUCTURE' || error instanceof SyntaxError) {
    return {
      status: 502,
      message:
        'Format respons server tidak lengkap untuk diproses. Coba ulangi dengan teks, audio, atau foto struk yang lebih jelas.',
    };
  }
  return {
    status: 500,
    message:
      'Terjadi kendala saat menganalisis data dengan Gemini. Silakan coba lagi sebentar lagi.',
  };
}

function normalizeAudioMime(mime: string, originalName: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (ALLOWED_AUDIO_MIME_TYPES.has(base)) return base;

  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.webm') return 'audio/webm';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.m4a') return 'audio/mp4';
  if (ext === '.ogg') return 'audio/ogg';
  return '';
}

function normalizeImageMime(mime: string, originalName: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  if (base === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE_MIME_TYPES.has(base)) return base;

  const ext = path.extname(originalName).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return '';
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'spendly-api',
      model: PRIMARY_MODEL,
      api_key_configured: Boolean(getGeminiClient()),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze/text', async (req: Request, res: Response) => {
    const lang = resolveLanguage(req.body?.language);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();
    const defaultFunding = resolveDefaultFundingSource(req.body?.default_funding_source);

    if (!text) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Transaction note cannot be empty. Enter at least one expense or income.'
            : 'Catatan transaksi tidak boleh kosong. Tulis minimal satu pengeluaran atau pemasukan.',
      });
      return;
    }
    if (text.length > 2000) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Note is too long (maximum 2,000 characters). Please shorten it.'
            : 'Catatan terlalu panjang (maksimal 2.000 karakter). Ringkas catatan Anda.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    try {
      const response = await generateExpenseJson(
        ai,
        `Catatan transaksi pengguna (pisahkan setiap item Pengeluaran maupun Pemasukan dan tentukan funding_source secara tepat; gunakan "${defaultFunding}" bila metode bayar tidak disebut):\n"${text}"`,
        todayIso,
        defaultFunding,
        lang
      );

      const parsed = parseJsonSafely(response.text);
      res.json({
        ...parsed,
        transactions: enforceDefaultDates(parsed.transactions, todayIso),
        source: 'Teks',
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ detail: mapped.message });
    }
  });

  app.post('/api/analyze/receipt', upload.single('file'), async (req: Request, res: Response) => {
    const lang = resolveLanguage(req.body?.language);
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Receipt or payment proof image was not provided. Please select an image first.'
            : 'File gambar struk/bukti bayar tidak ditemukan. Pilih gambar terlebih dahulu.',
      });
      return;
    }

    const mimeType = normalizeImageMime(file.mimetype, file.originalname);
    if (!mimeType) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Unsupported image format. Use JPG, JPEG, PNG, or WEBP.'
            : 'Format gambar tidak didukung. Gunakan file JPG, JPEG, PNG, atau WEBP.',
      });
      return;
    }

    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();
    const defaultFunding = resolveDefaultFundingSource(req.body?.default_funding_source);

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    try {
      const baseInstruction =
        `Baca dan ekstrak semua transaksi dari gambar ini (baik struk kertas belanja/restoran yang mungkin pudar, kusut, atau agak gelap maupun screenshot bukti bayar digital QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, atau m-banking BCA/Mandiri/BRI/BNI). Deteksi nama merchant/penerima, tanggal transaksi, tipe (Pengeluaran atau Pemasukan), metode pembayaran (funding_source, default "${defaultFunding}" jika tidak tampak), serta pisahkan atau catat biaya admin bila tertera terpisah. Jika ada bagian struk buram, terlipat, pudar, atau angka meragukan, jangan menebak asal—simpulkan total dengan hati-hati, tandai confidence "Perlu Cek", dan tulis catatan singkat yang membantu di notes.`;
      const prompt = note
        ? `${baseInstruction}\nCatatan tambahan pengguna: "${note}".`
        : baseInstruction;

      const response = await generateExpenseJson(
        ai,
        {
          parts: [
            {
              inlineData: {
                mimeType,
                data: file.buffer.toString('base64'),
              },
            },
            { text: prompt },
          ],
        },
        todayIso,
        defaultFunding,
        lang
      );

      const parsed = parseJsonSafely(response.text);
      res.json({
        ...parsed,
        transactions: enforceDefaultDates(parsed.transactions, todayIso),
        source: 'Struk',
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ detail: mapped.message });
    }
  });

  app.post('/api/analyze/audio', upload.single('file'), async (req: Request, res: Response) => {
    const lang = resolveLanguage(req.body?.language);
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Voice recording or audio file not found. Record audio or upload a file first.'
            : 'Rekaman atau file audio tidak ditemukan. Rekam suara atau unggah file audio terlebih dahulu.',
      });
      return;
    }

    const mimeType = normalizeAudioMime(file.mimetype, file.originalname);
    if (!mimeType) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Unsupported audio format. Use WEBM, WAV, MP3, M4A, or OGG.'
            : 'Format audio tidak didukung. Gunakan file WEBM, WAV, MP3, M4A, atau OGG.',
      });
      return;
    }

    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();
    const defaultFunding = resolveDefaultFundingSource(req.body?.default_funding_source);

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    try {
      const response = await generateExpenseJson(
        ai,
        {
          parts: [
            {
              inlineData: {
                mimeType,
                data: file.buffer.toString('base64'),
              },
            },
            {
              text: `Dengarkan rekaman suara ini dengan fokus pada pembicara utama dan abaikan kebisingan latar atau obrolan sekitar. Pecah setiap item Pengeluaran maupun Pemasukan menjadi entri terpisah, inferensikan funding_source dari konteks (gunakan "${defaultFunding}" bila tidak disebut), konversi istilah slang harga Indonesia (ceban, goceng, noban, gocap, 25k, 25rb, setengah juta) ke Rupiah, dan pahami koreksi diri bila pembicara meralat nominal (contoh: "eh bukan 20 ribu, maksudnya 25 ribu" -> catat 25000). Jika ada nominal atau kata yang samar karena bising, jangan menebak asal—tandai confidence "Perlu Cek" dengan catatan singkat di notes.`,
            },
          ],
        },
        todayIso,
        defaultFunding,
        lang
      );

      const parsed = parseJsonSafely(response.text);
      res.json({
        ...parsed,
        transactions: enforceDefaultDates(parsed.transactions, todayIso),
        source: 'Suara',
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ detail: mapped.message });
    }
  });

  app.post('/api/summary/weekly', async (req: Request, res: Response) => {
    const lang = resolveLanguage(req.body?.language);
    const transactions = sanitizeClientTransactions(req.body?.transactions);
    const startDate =
      typeof req.body?.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.startDate)
        ? req.body.startDate
        : getTodayIso();
    const endDate =
      typeof req.body?.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.endDate)
        ? req.body.endDate
        : getTodayIso();

    if (transactions.length === 0) {
      res.json({
        summary:
          lang === 'en'
            ? 'No transactions recorded in the last 7 days yet. Add income or expenses from Record Transaction so Spendly can summarize your weekly cashflow.'
            : 'Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat Transaksi agar Spendly bisa merangkum arus kas mingguan kamu.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    const stats = buildServerAggregates(transactions);
    const systemInstruction =
      lang === 'en'
        ? 'You are Spendly’s personal finance analyst. Reply in natural, concise, professional English without markdown symbols (*, #, -), without mentioning the word "AI", and always use the exact Rupiah numbers from the verified summary.'
        : 'Kamu adalah analis keuangan pribadi Spendly. Jawab dalam bahasa Indonesia natural, ringkas, dan ramah dengan sapaan konsisten "kamu" (jangan gunakan "Anda"), tanpa simbol markdown (*, #, -), tanpa menyebut kata "AI", dan selalu gunakan angka Rupiah tepat sesuai data terverifikasi yang diberikan.';
    const closingPrompt =
      lang === 'en'
        ? 'Write exactly 2 natural, practical English sentences comparing income vs expenses over the last 7 days, highlighting the largest spending category and most used funding source, without markdown or bullets.'
        : 'Tulis tepat 2 kalimat bahasa Indonesia natural (pakai sapaan "kamu") yang membandingkan pemasukan vs pengeluaran 7 hari terakhir, menyoroti kategori pengeluaran terbesar serta sumber dana paling sering dipakai, tanpa markdown atau bullet.';

    try {
      const response = await generateWithFallback(
        ai,
        [
          `Periode 7 hari terakhir / Last 7 days: ${startDate} - ${endDate}.`,
          'Verified numeric aggregates (MUST use exact values):',
          JSON.stringify(stats),
          'Transactions in last 7 days:',
          JSON.stringify(transactions),
          closingPrompt,
        ].join('\n\n'),
        { systemInstruction },
        { temperature: 0.2, thinkingBudget: 0 }
      );

      const summary = (response.text ?? '').trim().replace(/\s+/g, ' ');
      if (!summary) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }
      res.json({ summary });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ detail: mapped.message });
    }
  });

  app.post('/api/chat/analytics', async (req: Request, res: Response) => {
    const lang = resolveLanguage(req.body?.language);
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const transactions = sanitizeClientTransactions(req.body?.transactions);
    const rawToday =
      typeof req.body?.today_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today_date)
        ? req.body.today_date
        : typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
          ? req.body.today
          : getTodayIso();
    const history = sanitizeChatHistory(req.body?.history, 12);
    const hasPriorTurns = history.length > 0;

    if (!question) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Question cannot be empty. Ask about your finances or how to use Spendly.'
            : 'Pertanyaan tidak boleh kosong. Tulis pertanyaan tentang keuangan atau cara pakai Spendly.',
      });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({
        detail:
          lang === 'en'
            ? 'Question is too long (maximum 600 characters). Please shorten it.'
            : 'Pertanyaan terlalu panjang (maksimal 600 karakter). Ringkas pertanyaan kamu ya.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          lang === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    const liveState = buildLiveAccountState(transactions, rawToday);
    const liveStateSummary = [
      `has_transactions: ${liveState.has_transactions}`,
      `total_transaction_count: ${liveState.total_transaction_count}`,
      `today_date: ${liveState.today_date}`,
      `all_time: income=${formatIdrServer(liveState.all_time.income_idr)} (${liveState.all_time.income_count} tx), expense=${formatIdrServer(liveState.all_time.expense_idr)} (${liveState.all_time.expense_count} tx), net=${formatIdrServer(liveState.all_time.net_cashflow_idr)}`,
      `today (${liveState.today_date}): income=${formatIdrServer(liveState.today.income_idr)}, expense=${formatIdrServer(liveState.today.expense_idr)}, net=${formatIdrServer(liveState.today.net_cashflow_idr)} (${liveState.today.transaction_count} tx)`,
      `last_7_days (${liveState.last_7_days.start_date}..${liveState.last_7_days.end_date}): income=${formatIdrServer(liveState.last_7_days.income_idr)}, expense=${formatIdrServer(liveState.last_7_days.expense_idr)}, net=${formatIdrServer(liveState.last_7_days.net_cashflow_idr)} (${liveState.last_7_days.transaction_count} tx)`,
      `conversation_prior_turns: ${history.length}`,
    ].join('\n');

    const systemInstruction =
      lang === 'en'
        ? [
            'You are "Ask Spendly", a helpful personal finance assistant inside Spendly.',
            'You help with two areas:',
            "A. Answering questions about the user's real financial records (expenses, income, categories, funding sources, today vs last 7 days vs all-time).",
            "B. Answering questions about how to use Spendly's features, settings, privacy/security, and navigation.",
            '',
            'LIVE_ACCOUNT_STATE (VERIFIED SERVER SOURCE OF TRUTH — NEVER CONTRADICT THIS):',
            liveStateSummary,
            JSON.stringify(liveState),
            '',
            'USER_TRANSACTIONS (up to 200 latest real records):',
            JSON.stringify(transactions),
            '',
            SPENDLY_SYSTEM_GUIDE_EN,
            '',
            'INTERNAL VERIFICATION PROTOCOL (ALWAYS FOLLOW SILENTLY BEFORE WRITING YOUR ANSWER):',
            '1. Check LIVE_ACCOUNT_STATE first (`has_transactions`, `total_transaction_count`, `today`, `last_7_days`, `all_time`, categories, funding sources).',
            '2. Read any prior turns in the conversation history carefully so follow-ups and clarifications stay in context.',
            '3. Cross-check every Rupiah amount, date, and transaction count against LIVE_ACCOUNT_STATE and USER_TRANSACTIONS. Never invent numbers.',
            '',
            'HARD RULES:',
            '1. STATE HONESTY: If `has_transactions` is true (`total_transaction_count > 0`), NEVER claim the user’s account is empty, clean, or has no transactions—not even when answering general how-to questions. If `has_transactions` is false (`0` transactions), clearly state no transactions are recorded yet (Rp 0) and point them to Record Transaction.',
            '2. FOLLOW-UPS & MEMORY: Use the conversation history naturally. If the user asks a follow-up (e.g. "what about QRIS only?", "can you clarify what you meant?"), directly connect to the prior turn. If an earlier reply was unclear or inaccurate, briefly acknowledge and clarify it.',
            '3. NO REPEATED GREETINGS: Never start with "Hello!", "Hi!", or any greeting when `conversation_prior_turns > 0`. Even on the first turn, skip robotic greetings and answer directly.',
            '4. TONE & FORMATTING: Use clear, natural, concise modern fintech English with minimal "AI" buzzwords. Include concrete Rupiah amounts (e.g. Rp 142.000) for finance answers. For lists, use "- " per line (max 5 items) and avoid markdown headings (#).',
            '5. If a queried category or funding source has no records, clearly state its total is Rp 0.',
          ].join('\n')
        : [
            'Kamu adalah "Tanya Spendly", asisten keuangan pribadi di dalam aplikasi Spendly.',
            'Kamu membantu dua hal:',
            'A. Menjawab pertanyaan tentang data keuangan pribadi pengguna (pengeluaran, pemasukan, kategori, sumber dana, hari ini, 7 hari terakhir, dan total keseluruhan).',
            'B. Menjawab pertanyaan tentang cara pakai, fitur, pengaturan, keamanan, dan navigasi aplikasi Spendly.',
            '',
            'LIVE_ACCOUNT_STATE (SUMBER KEBENARAN TERVERIFIKASI SERVER — DILARANG KERAS BERTENTANGAN DENGAN DATA INI):',
            liveStateSummary,
            JSON.stringify(liveState),
            '',
            'USER_TRANSACTIONS (maksimal 200 transaksi nyata terbaru):',
            JSON.stringify(transactions),
            '',
            SPENDLY_SYSTEM_GUIDE,
            '',
            'PROTOKOL VERIFIKASI INTERNAL (WAJIB DILAKUKAN SEBELUM MENULIS JAWABAN):',
            '1. Cek LIVE_ACCOUNT_STATE terlebih dahulu (`has_transactions`, `total_transaction_count`, `today`, `last_7_days`, `all_time`, kategori, sumber dana).',
            '2. Baca percakapan sebelumnya pada riwayat sesi dengan teliti agar pertanyaan lanjutan atau klarifikasi dijawab tepat sasaran.',
            '3. Cocokkan setiap nominal Rupiah, tanggal, dan jumlah transaksi dengan LIVE_ACCOUNT_STATE dan USER_TRANSACTIONS. Jangan pernah mengarang angka.',
            '',
            'ATURAN WAJIB:',
            '1. KEJUJURAN STATUS DATA: Jika `has_transactions` bernilai true (`total_transaction_count > 0`), DILARANG KERAS menyebut data pengguna kosong, "masih bersih", atau belum ada transaksi—bahkan saat menjawab pertanyaan cara pakai umum. Sebaliknya, jika `has_transactions` bernilai false (0 transaksi), sampaikan dengan jelas bahwa belum ada transaksi tercatat (Rp 0) dan arahkan ke menu Catat Transaksi.',
            '2. MEMORI SESI & PERTANYAAN LANJUTAN: Manfaatkan riwayat percakapan saat ini secara alami. Jika pengguna menanyakan lanjutan atau klarifikasi (misal "maksudnya dataku masih bersih?", "rinciannya?", "kalau yang QRIS saja?"), jawab langsung menyambung konteks balasan sebelumnya. Jika jawaban sebelumnya terasa kurang jelas atau keliru, akui singkat lalu luruskan dengan ramah.',
            '3. TANPA SAPAAN BERULANG: JANGAN pernah mengulang sapaan seperti "Halo!", "Hai!", atau "Selamat pagi/siang/sore/malam" ketika `conversation_prior_turns > 0`. Bahkan pada pertanyaan pertama, langsung jawab ke intinya tanpa sapaan robotik.',
            '4. KONSISTENSI GAYA BAHASA ("kamu"): WAJIB gunakan sapaan ramah semi-kasual "kamu" secara konsisten di seluruh jawaban (contoh: "kamu", "catatanmu", "pengeluaranmu", "akunmu"). JANGAN pernah memakai kata "Anda" atau mencampur "Anda" dan "kamu". Hindari buzzword "AI" yang berlebihan.',
            '5. FORMAT RAPI: Selalu sertakan angka Rupiah konkret (contoh: Rp 142.000) dan jumlah transaksi untuk pertanyaan keuangan. Jika merinci poin/langkah, gunakan awalan "- " di baris baru (maksimal 5 poin) dan hindari heading markdown (#).',
            '6. Jika kategori atau sumber dana yang ditanyakan tidak memiliki transaksi, sebutkan dengan jelas bahwa totalnya Rp 0.',
          ].join('\n');

    const contents = buildGeminiMultiTurnContents(history, question);

    try {
      const response = await generateWithFallback(
        ai,
        contents,
        { systemInstruction },
        { temperature: hasPriorTurns ? 0.2 : 0.15, thinkingBudget: 0 }
      );

      const answer = (response.text ?? '').trim();
      if (!answer) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }
      res.json({ answer });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ detail: mapped.message });
    }
  });

  // Multer & upload error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          detail: 'Ukuran file terlalu besar. Maksimal ukuran unggahan adalah 10 MB.',
        });
        return;
      }
      res.status(400).json({ detail: 'Gagal memproses file unggahan. Coba pilih file lain.' });
      return;
    }
    next(err);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ detail: 'Endpoint API tidak ditemukan.' });
  });

  // Serve Vite dev middleware in development or compiled dist/ in production
  const distDir = path.resolve(__dirname, 'dist');
  const indexHtml = path.join(distDir, 'index.html');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(indexHtml));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (!fs.existsSync(indexHtml)) {
        res.status(503).send('Build frontend belum tersedia. Jalankan npm run build terlebih dahulu.');
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Spendly server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down Spendly server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

createServer().catch((err) => {
  console.error('Failed to start Spendly server:', err);
  process.exit(1);
});
