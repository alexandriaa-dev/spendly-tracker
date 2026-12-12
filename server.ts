import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_CATEGORIES = [
  'Makanan & Minuman',
  'Transportasi',
  'Belanja Harian',
  'Tagihan & Utilitas',
  'Hiburan & Gaya Hidup',
  'Produktivitas & Lainnya',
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

function buildSystemInstruction(todayIso: string): string {
  return [
    'Kamu adalah asisten pencatat pengeluaran harian pribadi bernama Spendly khusus untuk pengguna di Indonesia.',
    `Tanggal hari ini adalah ${todayIso}. Gunakan tanggal ini sebagai default format YYYY-MM-DD jika pengguna atau struk tidak menyebutkan tanggal.`,
    'Tugasmu: Ekstrak SEMUA transaksi pengeluaran dari input (rekaman suara bahasa Indonesia santai, foto struk belanja/restoran, atau catatan teks bebas) menjadi daftar objek JSON terstruktur.',
    'Pahami istilah harga & slang uang Indonesia dengan akurat:',
    '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
    '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000, "cepek" = 100 atau 100000 sesuai konteks',
    '- "jt", "juta" = x1.000.000, "setengah juta" = 500000',
    '- Pecah beberapa pengeluaran dalam satu kalimat menjadi item terpisah (misal: "ayam geprek 18rb, es teh goceng, parkir 2rb" -> 3 transaksi terpisah).',
    '- Untuk struk retail/restoran: ekstrak setiap item utama secara ringkas atau total tagihan yang akurat (jangan menghitung ganda subtotal dan grand total; sertakan pajak/PPN secara wajar bila ada).',
    '- Kategori WAJIB salah satu dari: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
    '- Nominal `amount_idr` harus berupa bilangan bulat positif dalam Rupiah (tanpa titik, koma, atau simbol Rp).',
    '- Tingkat keyakinan `confidence` WAJIB salah satu dari "Tinggi", "Sedang", atau "Perlu Cek". Setel ke "Perlu Cek" jika audio kurang jelas, foto struk buram/terpotong, atau nominal ambigu, lalu beri penjelasan singkat pada `notes`.',
    '- Isi `summary_insight` dengan 1-2 kalimat bahasa Indonesia yang natural, padat, dan membantu merangkum pola pengeluaran dari input ini.',
  ].join('\n');
}

const EXPENSE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transactions: {
      type: Type.ARRAY,
      description: 'Daftar transaksi pengeluaran yang berhasil diekstrak.',
      items: {
        type: Type.OBJECT,
        properties: {
          item: {
            type: Type.STRING,
            description: 'Nama item atau deskripsi pengeluaran singkat dalam bahasa Indonesia.',
          },
          category: {
            type: Type.STRING,
            enum: ALLOWED_CATEGORIES,
            description: 'Kategori pengeluaran.',
          },
          amount_idr: {
            type: Type.INTEGER,
            description: 'Nominal pengeluaran dalam Rupiah (bilangan bulat positif).',
          },
          date: {
            type: Type.STRING,
            description: 'Tanggal transaksi format YYYY-MM-DD.',
          },
          confidence: {
            type: Type.STRING,
            enum: ALLOWED_CONFIDENCE,
            description: 'Tingkat keyakinan ekstraksi.',
          },
          notes: {
            type: Type.STRING,
            description: 'Catatan verifikasi singkat opsional.',
          },
        },
        required: ['item', 'category', 'amount_idr', 'date', 'confidence'],
      },
    },
    summary_insight: {
      type: Type.STRING,
      description: 'Ringkasan 1-2 kalimat bahasa Indonesia mengenai pola pengeluaran yang baru dicatat.',
    },
  },
  required: ['transactions', 'summary_insight'],
};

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

async function generateExpenseJson(
  ai: GoogleGenAI,
  contents: unknown,
  todayIso: string
) {
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.models.generateContent({
          model,
          contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
          config: {
            systemInstruction: buildSystemInstruction(todayIso),
            responseMimeType: 'application/json',
            responseSchema: EXPENSE_RESPONSE_SCHEMA,
          },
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
          break; // Try next model immediately
        }
        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        if (isTransient) {
          break; // Fall back to secondary model
        }
        throw err;
      }
    }
  }

  throw lastError;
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
      'Terjadi kendala saat menganalisis pengeluaran dengan Gemini. Silakan coba lagi sebentar lagi.',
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
  app.use(express.json({ limit: '1mb' }));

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
        detail: 'Catatan pengeluaran tidak boleh kosong. Tulis minimal satu pengeluaran.',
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
        `Catatan pengeluaran pengguna:\n"${text}"`,
        todayIso
      );

      const parsed = parseJsonSafely(response.text);
      res.json({
        ...parsed,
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
        detail: 'File gambar struk tidak ditemukan. Pilih foto struk terlebih dahulu.',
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
      const prompt = note
        ? `Baca dan ekstrak daftar pengeluaran dari foto struk ini. Catatan tambahan pengguna: "${note}". Jika ada bagian buram atau tidak terbaca jelas, tandai confidence sebagai "Perlu Cek".`
        : 'Baca dan ekstrak daftar pengeluaran dari foto struk ini secara akurat. Jika ada angka atau tulisan buram/terpotong, tandai confidence sebagai "Perlu Cek".';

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
              text: 'Dengarkan rekaman suara bahasa Indonesia ini, pecah setiap item pengeluaran menjadi entri terpisah, konversi slang harga (rb, goceng, ceban, dll) ke Rupiah, dan tandai confidence "Perlu Cek" jika suara tidak jelas.',
            },
          ],
        },
        todayIso
      );

      const parsed = parseJsonSafely(response.text);
      res.json({
        ...parsed,
        source: 'Suara',
      });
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

  // Serve Vite dev middleware in development or compiled dist/ in production (including Cloud Run)
  const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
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
