import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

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
const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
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

function buildSystemInstruction(todayIso: string): string {
  return [
    'Kamu adalah asisten pencatat keuangan harian pribadi bernama Spendly khusus untuk pengguna di Indonesia.',
    `Tanggal hari ini adalah ${todayIso}.`,
    'ATURAN TANGGAL KETAT (WAJIB DIPATUHI):',
    `- Jika teks, rekaman suara, atau foto struk/bukti bayar TIDAK menyebutkan atau menampilkan tanggal transaksi secara eksplisit (termasuk ucapan seperti "tadi", "barusan", atau tanpa keterangan hari), kamu WAJIB mengisi has_explicit_date = false dan date = "${todayIso}". JANGAN PERNAH menebak, mengarang, atau memakai tahun/tanggal lain.`,
    `- Isi has_explicit_date = true HANYA jika tanggal spesifik (misal "10 Des", "12/04/2026") atau waktu relatif lampau (misal "kemarin", "2 hari lalu") benar-benar disebutkan secara eksplisit atau tercetak jelas di struk/screenshot; jika relatif, hitung mundur secara akurat dari ${todayIso}.`,
    'Tugasmu: Ekstrak SEMUA transaksi (baik Pengeluaran maupun Pemasukan) dari input (rekaman suara bahasa Indonesia santai, foto struk kertas, screenshot bukti bayar digital, atau catatan teks bebas) menjadi daftar objek JSON terstruktur.',
    '',
    'ATURAN TIPE TRANSAKSI (`type`):',
    '- WAJIB salah satu dari: "Pengeluaran" atau "Pemasukan".',
    '- Pengguna dapat menyebutkan pemasukan dan pengeluaran sekaligus dalam satu kalimat/audio (contoh: "Dapat kiriman 500rb, terus beli ayam geprek 18rb dan parkir 2rb" -> 1 baris Pemasukan dan 2 baris Pengeluaran).',
    '- Tanda pemasukan: gaji, honor, freelance, transfer masuk, kiriman, uang saku, cashback/refund besar, omzet, penjualan, hasil bisnis, bonus.',
    '- Untuk `type = "Pengeluaran"`, pilih kategori dari: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
    '- Untuk `type = "Pemasukan"`, pilih kategori dari: "Gaji & Freelance", "Kiriman & Uang Saku", "Penjualan & Bisnis", "Lainnya".',
    '',
    'ATURAN SUMBER DANA (`funding_source`):',
    '- WAJIB salah satu dari: "Tunai", "QRIS / E-Wallet", "Transfer Bank", "Kartu Debit/Kredit".',
    '- Inferensi otomatis dari konteks: cash/tunai/parkir/warung tanpa disebut e-wallet -> "Tunai"; QRIS/GoPay/OVO/DANA/ShopeePay/LinkAja -> "QRIS / E-Wallet"; transfer/BCA/Mandiri/BRI/BNI/SeaBank/Jago/BI-FAST/m-banking/VA -> "Transfer Bank"; kartu debit/kredit/gesek/EDC/Visa/Mastercard -> "Kartu Debit/Kredit".',
    '- Jika tidak disebutkan dan tidak ada petunjuk metode pembayaran, default ke "Tunai".',
    '',
    'PAHAMI SLANG HARGA INDONESIA:',
    '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
    '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000, "cepek" = 100 atau 100000 sesuai konteks',
    '- "jt", "juta" = x1.000.000, "setengah juta" = 500000',
    '- Pecah beberapa transaksi dalam satu kalimat menjadi item terpisah.',
    '',
    'ATURAN FOTO STRUK KERTAS & SCREENSHOT BUKTI BAYAR DIGITAL (QRIS, E-WALLET, M-BANKING):',
    '- Jika gambar adalah struk retail/restoran: ekstrak item utama atau total belanja akurat (jangan menghitung ganda subtotal dan grand total).',
    '- Jika gambar adalah screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking): deteksi nama merchant atau penerima, tanggal transaksi, tipe transaksi (Pengeluaran atau Pemasukan jika transfer masuk), dan metode pembayaran (`funding_source`).',
    '- Jika ada biaya admin / biaya transfer / biaya layanan yang tertera terpisah (misal Rp 2.500 atau Rp 6.500): pisahkan menjadi baris transaksi sendiri (atau catat rincian biaya admin pada `notes` jika nominalnya menyatu dan tidak mungkin dipisah) agar total tidak terhitung ganda.',
    '',
    'ATURAN OUTPUT & KEYAKINAN:',
    '- Nominal `amount_idr` harus bilangan bulat positif dalam Rupiah (tanpa titik, koma, atau simbol Rp).',
    '- `confidence` WAJIB salah satu dari "Tinggi", "Sedang", atau "Perlu Cek". Setel "Perlu Cek" bila audio kurang jelas, foto/screenshot buram/terpotong, atau nominal ambigu, lalu jelaskan alasannya di `notes`.',
    '- Isi `summary_insight` dengan 1-2 kalimat bahasa Indonesia natural yang merangkum arus kas atau pola transaksi dari input ini.',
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
        : 'Transaksi berhasil dianalisis oleh Spendly AI.',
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

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: unknown,
  config: Record<string, unknown>
) {
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.models.generateContent({
          model,
          contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
          config: config as Parameters<typeof ai.models.generateContent>[0]['config'],
        });
      } catch (err) {
        lastError = err;
        const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
        const isTransient =
          msg.includes('503') ||
          msg.includes('unavailable') ||
          msg.includes('high demand') ||
          msg.includes('429');
        const isModelUnavailable = msg.includes('404') || msg.includes('not_found');

        if (isModelUnavailable) {
          break;
        }
        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        if (isTransient) {
          break;
        }
        throw err;
      }
    }
  }

  throw lastError;
}

async function generateExpenseJson(
  ai: GoogleGenAI,
  contents: unknown,
  todayIso: string
) {
  return generateWithFallback(ai, contents, {
    systemInstruction: buildSystemInstruction(todayIso),
    responseMimeType: 'application/json',
    responseSchema: EXPENSE_RESPONSE_SCHEMA,
  });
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
        'Format respons AI tidak lengkap untuk diproses. Coba ulangi dengan teks, audio, atau foto struk yang lebih jelas.',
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
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();

    if (!text) {
      res.status(400).json({
        detail: 'Catatan transaksi tidak boleh kosong. Tulis minimal satu pengeluaran atau pemasukan.',
      });
      return;
    }
    if (text.length > 2000) {
      res.status(400).json({
        detail: 'Catatan terlalu panjang (maksimal 2.000 karakter). Ringkas catatan Anda.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    try {
      const response = await generateExpenseJson(
        ai,
        `Catatan transaksi pengguna (pisahkan setiap item Pengeluaran maupun Pemasukan dan tentukan funding_source secara tepat):\n"${text}"`,
        todayIso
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
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({
        detail: 'File gambar struk/bukti bayar tidak ditemukan. Pilih gambar terlebih dahulu.',
      });
      return;
    }

    const mimeType = normalizeImageMime(file.mimetype, file.originalname);
    if (!mimeType) {
      res.status(400).json({
        detail: 'Format gambar tidak didukung. Gunakan file JPG, JPEG, PNG, atau WEBP.',
      });
      return;
    }

    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    try {
      const baseInstruction =
        'Baca dan ekstrak semua transaksi dari gambar ini (baik struk kertas belanja/restoran maupun screenshot bukti bayar digital QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, atau m-banking BCA/Mandiri/BRI/BNI). Deteksi nama merchant/penerima, tanggal transaksi, tipe (Pengeluaran atau Pemasukan), metode pembayaran (funding_source), serta pisahkan atau catat biaya admin bila tertera terpisah. Jika ada angka atau teks buram/terpotong, tandai confidence sebagai "Perlu Cek".';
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
        todayIso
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
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({
        detail: 'Rekaman atau file audio tidak ditemukan. Rekam suara atau unggah file audio terlebih dahulu.',
      });
      return;
    }

    const mimeType = normalizeAudioMime(file.mimetype, file.originalname);
    if (!mimeType) {
      res.status(400).json({
        detail: 'Format audio tidak didukung. Gunakan file WEBM, WAV, MP3, M4A, atau OGG.',
      });
      return;
    }

    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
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
              text: 'Dengarkan rekaman suara bahasa Indonesia ini, pecah setiap item Pengeluaran maupun Pemasukan menjadi entri terpisah, inferensikan funding_source dari konteks, konversi slang harga (rb, goceng, ceban, dll) ke Rupiah, dan tandai confidence "Perlu Cek" jika audio kurang jelas.',
            },
          ],
        },
        todayIso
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
          'Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat AI agar Spendly dapat merangkum arus kas mingguan Anda.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    const stats = buildServerAggregates(transactions);

    try {
      const response = await generateWithFallback(
        ai,
        [
          `Periode 7 hari terakhir: ${startDate} s/d ${endDate}.`,
          `Ringkasan angka terverifikasi (WAJIB gunakan angka persis ini, jangan mengarang angka):`,
          JSON.stringify(stats),
          `Daftar transaksi periode 7 hari:`,
          JSON.stringify(transactions),
          'Tulis tepat 2 kalimat bahasa Indonesia natural, padat, dan praktis yang membandingkan pemasukan vs pengeluaran 7 hari terakhir, menyoroti kategori pengeluaran terbesar serta sumber dana paling sering dipakai, tanpa markdown atau bullet.',
        ].join('\n\n'),
        {
          systemInstruction:
            'Kamu adalah analis keuangan pribadi Spendly. Jawab dalam bahasa Indonesia natural, ringkas, profesional, tanpa simbol markdown (*, #, -), dan selalu gunakan angka Rupiah tepat sesuai data terverifikasi yang diberikan.',
        }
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
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const transactions = sanitizeClientTransactions(req.body?.transactions);
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : getTodayIso();

    if (!question) {
      res.status(400).json({
        detail: 'Pertanyaan tidak boleh kosong. Tulis pertanyaan tentang keuangan Anda.',
      });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({
        detail: 'Pertanyaan terlalu panjang (maksimal 600 karakter). Ringkas pertanyaan Anda.',
      });
      return;
    }

    if (transactions.length === 0) {
      res.json({
        answer:
          'Belum ada data transaksi tersimpan untuk dianalisis. Silakan catat beberapa pemasukan atau pengeluaran di halaman Catat AI terlebih dahulu.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY belum terkonfigurasi di server. Atur variabel lingkungan GEMINI_API_KEY terlebih dahulu.',
      });
      return;
    }

    const stats = buildServerAggregates(transactions);
    const formattedHeader = [
      `Tanggal hari ini: ${todayIso}`,
      `Total Pemasukan: ${formatIdrServer(stats.total_income_idr)} (${stats.income_count} transaksi)`,
      `Total Pengeluaran: ${formatIdrServer(stats.total_expense_idr)} (${stats.expense_count} transaksi)`,
      `Arus Kas Bersih: ${formatIdrServer(stats.net_cashflow_idr)}`,
    ].join('\n');

    try {
      const response = await generateWithFallback(
        ai,
        [
          'RINGKASAN TERVERIFIKASI SERVER (gunakan angka ini sebagai sumber kebenaran):',
          formattedHeader,
          JSON.stringify(stats),
          '',
          'DAFTAR TRANSAKSI PENGGUNA (maks 200 terbaru):',
          JSON.stringify(transactions),
          '',
          `PERTANYAAN PENGGUNA: "${question}"`,
        ].join('\n'),
        {
          systemInstruction: [
            'Kamu adalah "Tanya Spendly", asisten analitik keuangan pribadi berbahasa Indonesia yang menjawab pertanyaan berdasarkan data transaksi milik pengguna sendiri.',
            'ATURAN KETAT:',
            '1. Jawab HANYA berdasarkan data transaksi dan ringkasan terverifikasi yang diberikan. JANGAN PERNAH mengarang angka atau transaksi yang tidak ada di data.',
            '2. Selalu sertakan angka Rupiah konkret (contoh: Rp 142.000) dan jumlah transaksi bila relevan.',
            '3. Gunakan bahasa Indonesia yang natural, ramah, ringkas, dan mudah dipindai.',
            '4. Jika merinci beberapa poin, gunakan format daftar dengan awalan "- " di baris baru (maksimal 4 poin) dan hindari heading markdown (#) atau tabel rumit.',
            '5. Jika data untuk pertanyaan tertentu tidak tersedia (misal kategori tertentu Rp 0), katakan terus terang bahwa nilainya Rp 0 atau belum tercatat.',
          ].join('\n'),
        }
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
