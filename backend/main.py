import io
import json
import os
import re
from datetime import date, datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, ValidationError

load_dotenv()

PRIMARY_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
FALLBACK_MODEL = "gemini-4-hydrogen"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_IMAGE_MIMES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

ALLOWED_AUDIO_MIMES = {
    "audio/webm",
    "audio/wav",
    "audio/x-wav",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/ogg",
    "video/webm",
}


class TransactionType(str, Enum):
    PENGELUARAN = "Pengeluaran"
    PEMASUKAN = "Pemasukan"


class TransactionCategory(str, Enum):
    MAKANAN_MINUMAN = "Makanan & Minuman"
    TRANSPORTASI = "Transportasi"
    BELANJA_HARIAN = "Belanja Harian"
    TAGIHAN_UTILITAS = "Tagihan & Utilitas"
    HIBURAN_GAYA_HIDUP = "Hiburan & Gaya Hidup"
    PRODUKTIVITAS_LAINNYA = "Produktivitas & Lainnya"
    GAJI_FREELANCE = "Gaji & Freelance"
    KIRIMAN_UANG_SAKU = "Kiriman & Uang Saku"
    PENJUALAN_BISNIS = "Penjualan & Bisnis"
    LAINNYA = "Lainnya"


class FundingSource(str, Enum):
    TUNAI = "Tunai"
    QRIS_EWALLET = "QRIS / E-Wallet"
    TRANSFER_BANK = "Transfer Bank"
    KARTU_DEBIT_KREDIT = "Kartu Debit/Kredit"


class ConfidenceLevel(str, Enum):
    TINGGI = "Tinggi"
    SEDANG = "Sedang"
    PERLU_CEK = "Perlu Cek"


class ExtractedTransaction(BaseModel):
    type: TransactionType = Field(
        default=TransactionType.PENGELUARAN,
        description="Jenis transaksi: Pengeluaran atau Pemasukan.",
    )
    item: str = Field(
        ...,
        description="Nama item, merchant, atau deskripsi singkat transaksi dalam bahasa Indonesia.",
    )
    category: TransactionCategory = Field(
        ...,
        description="Kategori transaksi sesuai daftar enum yang ditentukan.",
    )
    funding_source: FundingSource = Field(
        default=FundingSource.TUNAI,
        description="Sumber dana / metode pembayaran transaksi.",
    )
    amount_idr: int = Field(
        ...,
        ge=0,
        description="Nominal transaksi dalam Rupiah (bilangan bulat positif).",
    )
    date: str = Field(
        ...,
        description="Tanggal transaksi format YYYY-MM-DD (WAJIB tanggal hari ini jika tidak disebut secara eksplisit).",
    )
    has_explicit_date: bool = Field(
        default=False,
        description="True HANYA jika tanggal atau waktu relatif lampau disebutkan eksplisit di teks/audio atau tercetak di struk; false jika tidak ada tanggal di input.",
    )
    confidence: ConfidenceLevel = Field(
        ...,
        description="Tingkat keyakinan AI: Tinggi, Sedang, atau Perlu Cek.",
    )
    notes: Optional[str] = Field(
        default=None,
        description="Catatan verifikasi singkat opsional dalam bahasa Indonesia.",
    )


class ExpenseExtractionResult(BaseModel):
    transactions: List[ExtractedTransaction] = Field(
        default_factory=list,
        description="Daftar seluruh transaksi pengeluaran dan/atau pemasukan yang diekstrak dari input.",
    )
    summary_insight: str = Field(
        ...,
        description="Ringkasan singkat 1-2 kalimat bahasa Indonesia tentang transaksi yang dicatat.",
    )


class AnalyzeTextRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    today: Optional[str] = None


class AnalyzeApiResponse(BaseModel):
    transactions: List[ExtractedTransaction]
    summary_insight: str
    source: str


class ClientTransactionPayload(BaseModel):
    type: Optional[str] = "Pengeluaran"
    item: str = Field(..., max_length=160)
    category: str = Field(..., max_length=80)
    funding_source: Optional[str] = "Tunai"
    amount_idr: int = Field(..., ge=0)
    date: str = Field(..., max_length=20)
    source: Optional[str] = "Teks"
    confidence: Optional[str] = "Tinggi"


class WeeklySummaryRequest(BaseModel):
    transactions: List[ClientTransactionPayload] = Field(default_factory=list, max_length=200)
    startDate: Optional[str] = None
    endDate: Optional[str] = None


class WeeklySummaryResponse(BaseModel):
    summary: str


class AnalyticsChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=600)
    transactions: List[ClientTransactionPayload] = Field(default_factory=list, max_length=200)
    today: Optional[str] = None


class AnalyticsChatResponse(BaseModel):
    answer: str


def resolve_today_iso(raw_today: Optional[str]) -> str:
    if raw_today and re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_today.strip()):
        return raw_today.strip()
    return date.today().isoformat()


def format_idr_server(amount: int) -> str:
    sign = "-" if amount < 0 else ""
    formatted = f"{abs(amount):,}".replace(",", ".")
    return f"{sign}Rp {formatted}"


def build_system_instruction(today_iso: str) -> str:
    return "\n".join(
        [
            "Kamu adalah asisten pencatat keuangan harian pribadi bernama Spendly khusus untuk pengguna di Indonesia.",
            f"Tanggal hari ini adalah {today_iso}.",
            "ATURAN TANGGAL KETAT (WAJIB DIPATUHI):",
            f'- Jika teks, rekaman suara, atau foto struk/bukti bayar TIDAK menyebutkan atau menampilkan tanggal secara eksplisit (termasuk "tadi", "barusan", atau tanpa keterangan hari), WAJIB isi has_explicit_date = false dan date = "{today_iso}". JANGAN mengarang atau menebak tanggal lain.',
            f'- Isi has_explicit_date = true HANYA jika tanggal spesifik atau waktu relatif lampau ("kemarin", "2 hari lalu") benar-benar disebut eksplisit atau tercetak jelas di struk/screenshot; jika relatif, hitung mundur akurat dari {today_iso}.',
            "Tugasmu: Ekstrak SEMUA transaksi (baik Pengeluaran maupun Pemasukan) dari input (rekaman suara bahasa Indonesia santai, foto struk kertas, screenshot bukti bayar digital, atau catatan teks bebas) menjadi JSON terstruktur sesuai skema.",
            "ATURAN TIPE TRANSAKSI (type):",
            '- WAJIB "Pengeluaran" atau "Pemasukan". Satu kalimat dapat mengandung pemasukan dan pengeluaran sekaligus.',
            '- Kategori Pengeluaran: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
            '- Kategori Pemasukan: "Gaji & Freelance", "Kiriman & Uang Saku", "Penjualan & Bisnis", "Lainnya".',
            "ATURAN SUMBER DANA (funding_source):",
            '- WAJIB salah satu dari: "Tunai", "QRIS / E-Wallet", "Transfer Bank", "Kartu Debit/Kredit".',
            '- Inferensi dari konteks: cash/warung/parkir -> "Tunai"; QRIS/GoPay/OVO/DANA/ShopeePay -> "QRIS / E-Wallet"; BCA/Mandiri/BRI/BNI/SeaBank/transfer/m-banking -> "Transfer Bank"; kartu debit/kredit/EDC -> "Kartu Debit/Kredit". Default "Tunai" jika tidak disebutkan.',
            "Pahami istilah harga & slang uang Indonesia secara akurat:",
            '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
            '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000',
            '- "jt", "juta" = x1.000.000, "setengah juta" = 500000',
            "- Untuk foto struk kertas: ekstrak item belanja atau total transaksi akurat tanpa menghitung ganda subtotal dan grand total.",
            "- Untuk screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking): deteksi merchant/penerima, tanggal, metode pembayaran (funding_source), tipe transaksi, dan pisahkan/catat biaya admin bila tertera terpisah.",
            '- Setel confidence ke "Perlu Cek" apabila foto/screenshot buram/terpotong, suara kurang jelas, atau nominal ambigu, dan tulis alasan singkat di notes.',
            "- Tulis summary_insight 1-2 kalimat bahasa Indonesia yang padat dan informatif.",
        ]
    )


def build_server_aggregates(transactions: List[ClientTransactionPayload]) -> Dict:
    total_income = 0
    total_expense = 0
    income_count = 0
    expense_count = 0
    expense_by_category: Dict[str, int] = {}
    income_by_category: Dict[str, int] = {}
    by_funding_source: Dict[str, Dict[str, int]] = {}

    for tx in transactions:
        tx_type = "Pemasukan" if tx.type == "Pemasukan" else "Pengeluaran"
        fs = tx.funding_source or "Tunai"
        if fs not in by_funding_source:
            by_funding_source[fs] = {"count": 0, "expense": 0, "income": 0}
        by_funding_source[fs]["count"] += 1

        if tx_type == "Pemasukan":
            total_income += tx.amount_idr
            income_count += 1
            income_by_category[tx.category] = income_by_category.get(tx.category, 0) + tx.amount_idr
            by_funding_source[fs]["income"] += tx.amount_idr
        else:
            total_expense += tx.amount_idr
            expense_count += 1
            expense_by_category[tx.category] = expense_by_category.get(tx.category, 0) + tx.amount_idr
            by_funding_source[fs]["expense"] += tx.amount_idr

    return {
        "total_transactions": len(transactions),
        "total_income_idr": total_income,
        "total_expense_idr": total_expense,
        "net_cashflow_idr": total_income - total_expense,
        "income_count": income_count,
        "expense_count": expense_count,
        "expense_by_category": expense_by_category,
        "income_by_category": income_by_category,
        "by_funding_source": by_funding_source,
    }


def get_gemini_client() -> genai.Client:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise HTTPException(
            status_code=503,
            detail=(
                "GEMINI_API_KEY belum terkonfigurasi di server. "
                "Atur variabel lingkungan GEMINI_API_KEY pada Cloud Run atau file .env lokal."
            ),
        )
    return genai.Client(api_key=api_key)


def parse_structured_response(response) -> ExpenseExtractionResult:
    if getattr(response, "parsed", None) is not None:
        parsed = response.parsed
        if isinstance(parsed, ExpenseExtractionResult):
            return parsed
        try:
            return ExpenseExtractionResult.model_validate(parsed)
        except ValidationError:
            pass

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=502,
            detail="Respons Gemini kosong. Coba ulangi dengan input yang lebih jelas.",
        )

    cleaned = re.sub(r"^```(?:json)?\s*", "", raw_text, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()

    try:
        data = json.loads(cleaned)
        return ExpenseExtractionResult.model_validate(data)
    except (json.JSONDecodeError, ValidationError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Format JSON dari Gemini tidak sesuai skema. Silakan coba kirim ulang.",
        ) from exc


def enforce_default_dates(result: ExpenseExtractionResult, today_iso: str) -> ExpenseExtractionResult:
    normalized_items: List[ExtractedTransaction] = []
    for tx in result.transactions:
        resolved_date = today_iso
        if tx.has_explicit_date and re.fullmatch(r"\d{4}-\d{2}-\d{2}", (tx.date or "").strip()):
            try:
                date.fromisoformat(tx.date.strip())
                resolved_date = tx.date.strip()
            except ValueError:
                resolved_date = today_iso
        normalized_items.append(tx.model_copy(update={"date": resolved_date}))
    return result.model_copy(update={"transactions": normalized_items})


def generate_with_fallback(client: genai.Client, contents, config: genai_types.GenerateContentConfig):
    last_exc: Optional[Exception] = None
    for model_name in (PRIMARY_MODEL, FALLBACK_MODEL):
        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
        except (genai_errors.APIError, Exception) as exc:
            last_exc = exc
            msg = str(exc).lower()
            if "404" in msg or "not_found" in msg or "503" in msg or "unavailable" in msg:
                continue
            raise
    if last_exc:
        raise last_exc
    raise RuntimeError("No Gemini model succeeded")


def generate_expense_structured(client: genai.Client, contents, today_iso: str):
    config = genai_types.GenerateContentConfig(
        system_instruction=build_system_instruction(today_iso),
        response_mime_type="application/json",
        response_schema=ExpenseExtractionResult,
    )
    return generate_with_fallback(client, contents, config)


def handle_gemini_exception(exc: Exception) -> HTTPException:
    if isinstance(exc, HTTPException):
        return exc

    status_code = getattr(exc, "code", None)
    message = str(exc).lower()

    if status_code == 429 or "429" in message or "resource_exhausted" in message or "quota" in message:
        return HTTPException(
            status_code=429,
            detail="Batas kuota permintaan Gemini API sedang penuh (429). Tunggu beberapa detik lalu coba lagi.",
        )
    if status_code == 503 or "503" in message or "unavailable" in message or "high demand" in message:
        return HTTPException(
            status_code=503,
            detail="Layanan Gemini sedang sibuk sementara (503). Silakan coba kirim ulang beberapa detik lagi.",
        )
    if status_code in (401, 403) or "api_key_invalid" in message or "permission_denied" in message:
        return HTTPException(
            status_code=403,
            detail="GEMINI_API_KEY tidak valid atau ditolak oleh layanan Gemini. Periksa konfigurasi kunci API di server.",
        )
    return HTTPException(
        status_code=500,
        detail="Terjadi kendala saat menganalisis data dengan Gemini API. Silakan coba kembali.",
    )


def normalize_audio_mime(content_type: Optional[str], filename: Optional[str]) -> str:
    base = (content_type or "").split(";")[0].strip().lower()
    if base == "video/webm":
        return "audio/webm"
    if base in ("audio/x-m4a", "audio/m4a"):
        return "audio/mp4"
    if base == "audio/x-wav":
        return "audio/wav"
    if base == "audio/mp3":
        return "audio/mpeg"
    if base in ALLOWED_AUDIO_MIMES:
        return base

    ext = Path(filename or "").suffix.lower()
    mapping = {
        ".webm": "audio/webm",
        ".wav": "audio/wav",
        ".mp3": "audio/mpeg",
        ".m4a": "audio/mp4",
        ".ogg": "audio/ogg",
    }
    return mapping.get(ext, "")


def normalize_image_mime(content_type: Optional[str], filename: Optional[str]) -> str:
    base = (content_type or "").split(";")[0].strip().lower()
    if base == "image/jpg":
        return "image/jpeg"
    if base in ALLOWED_IMAGE_MIMES:
        return base

    ext = Path(filename or "").suffix.lower()
    mapping = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    }
    return mapping.get(ext, "")


app = FastAPI(
    title="Spendly Multimodal Expense API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
async def health_check():
    key = (os.getenv("GEMINI_API_KEY") or "").strip()
    return {
        "status": "ok",
        "service": "spendly-fastapi",
        "model": PRIMARY_MODEL,
        "api_key_configured": bool(key and key != "MY_GEMINI_API_KEY"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/analyze/text", response_model=AnalyzeApiResponse)
async def analyze_text(payload: AnalyzeTextRequest):
    cleaned_text = payload.text.strip()
    if not cleaned_text:
        raise HTTPException(
            status_code=400,
            detail="Catatan transaksi tidak boleh kosong.",
        )

    today_iso = resolve_today_iso(payload.today)
    client = get_gemini_client()

    try:
        response = generate_expense_structured(
            client,
            f'Catatan transaksi pengguna (pisahkan setiap item Pengeluaran maupun Pemasukan dan tentukan funding_source secara tepat):\n"{cleaned_text}"',
            today_iso,
        )
        extracted = enforce_default_dates(parse_structured_response(response), today_iso)
        return AnalyzeApiResponse(
            transactions=extracted.transactions,
            summary_insight=extracted.summary_insight,
            source="Teks",
        )
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


@app.post("/api/analyze/receipt", response_model=AnalyzeApiResponse)
async def analyze_receipt(
    file: UploadFile = File(...),
    note: Optional[str] = Form(default=None),
    today: Optional[str] = Form(default=None),
):
    mime_type = normalize_image_mime(file.content_type, file.filename)
    if not mime_type:
        raise HTTPException(
            status_code=400,
            detail="Format gambar tidak didukung. Gunakan file JPG, JPEG, PNG, atau WEBP.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File foto struk/bukti bayar kosong.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Ukuran gambar terlalu besar (maksimal 10 MB).",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail="File yang diunggah bukan gambar valid atau rusak. Pilih gambar yang jelas.",
        ) from exc

    today_iso = resolve_today_iso(today)
    safe_note = (note or "").strip()[:500]
    base_prompt = (
        "Baca dan ekstrak semua transaksi dari gambar ini (baik struk kertas belanja/restoran maupun screenshot bukti bayar digital QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, atau m-banking BCA/Mandiri/BRI/BNI). "
        "Deteksi merchant/penerima, tanggal, tipe (Pengeluaran atau Pemasukan), metode pembayaran (funding_source), serta pisahkan atau catat biaya admin bila tertera terpisah. "
        'Tandai confidence "Perlu Cek" bila tulisan atau angka buram/terpotong.'
    )
    prompt = f'{base_prompt}\nCatatan tambahan pengguna: "{safe_note}".' if safe_note else base_prompt

    client = get_gemini_client()
    try:
        response = generate_expense_structured(
            client,
            [
                genai_types.Part.from_bytes(data=raw_bytes, mime_type=mime_type),
                prompt,
            ],
            today_iso,
        )
        extracted = enforce_default_dates(parse_structured_response(response), today_iso)
        return AnalyzeApiResponse(
            transactions=extracted.transactions,
            summary_insight=extracted.summary_insight,
            source="Struk",
        )
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


@app.post("/api/analyze/audio", response_model=AnalyzeApiResponse)
async def analyze_audio(
    file: UploadFile = File(...),
    today: Optional[str] = Form(default=None),
):
    mime_type = normalize_audio_mime(file.content_type, file.filename)
    if not mime_type:
        raise HTTPException(
            status_code=400,
            detail="Format audio tidak didukung. Gunakan file WEBM, WAV, MP3, M4A, atau OGG.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File audio kosong.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Ukuran file audio terlalu besar (maksimal 10 MB).",
        )

    today_iso = resolve_today_iso(today)
    client = get_gemini_client()

    try:
        response = generate_expense_structured(
            client,
            [
                genai_types.Part.from_bytes(data=raw_bytes, mime_type=mime_type),
                (
                    "Dengarkan rekaman suara bahasa Indonesia ini, pecah setiap item Pengeluaran maupun Pemasukan menjadi entri terpisah, "
                    "inferensikan funding_source dari konteks, konversi istilah slang harga (rb, goceng, ceban, dll) ke Rupiah, "
                    'dan tandai confidence "Perlu Cek" jika audio kurang jelas.'
                ),
            ],
            today_iso,
        )
        extracted = enforce_default_dates(parse_structured_response(response), today_iso)
        return AnalyzeApiResponse(
            transactions=extracted.transactions,
            summary_insight=extracted.summary_insight,
            source="Suara",
        )
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


@app.post("/api/summary/weekly", response_model=WeeklySummaryResponse)
async def weekly_summary(payload: WeeklySummaryRequest):
    if not payload.transactions:
        return WeeklySummaryResponse(
            summary="Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat AI agar Spendly dapat merangkum arus kas mingguan Anda."
        )

    start_date = resolve_today_iso(payload.startDate)
    end_date = resolve_today_iso(payload.endDate)
    stats = build_server_aggregates(payload.transactions)
    serialized = [tx.model_dump() for tx in payload.transactions]

    client = get_gemini_client()
    config = genai_types.GenerateContentConfig(
        system_instruction=(
            "Kamu adalah analis keuangan pribadi Spendly. Jawab dalam bahasa Indonesia natural, ringkas, profesional, "
            "tanpa simbol markdown (*, #, -), dan selalu gunakan angka Rupiah tepat sesuai data terverifikasi yang diberikan."
        )
    )
    prompt = "\n\n".join(
        [
            f"Periode 7 hari terakhir: {start_date} s/d {end_date}.",
            "Ringkasan angka terverifikasi (WAJIB gunakan angka persis ini):",
            json.dumps(stats, ensure_ascii=False),
            "Daftar transaksi 7 hari terakhir:",
            json.dumps(serialized, ensure_ascii=False),
            "Tulis tepat 2 kalimat bahasa Indonesia natural yang membandingkan pemasukan vs pengeluaran 7 hari terakhir, menyoroti kategori pengeluaran terbesar serta sumber dana paling sering dipakai, tanpa markdown atau bullet.",
        ]
    )

    try:
        response = generate_with_fallback(client, prompt, config)
        summary_text = re.sub(r"\s+", " ", (getattr(response, "text", None) or "").strip())
        if not summary_text:
            raise HTTPException(status_code=502, detail="Respons ringkasan AI kosong.")
        return WeeklySummaryResponse(summary=summary_text)
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


@app.post("/api/chat/analytics", response_model=AnalyticsChatResponse)
async def chat_analytics(payload: AnalyticsChatRequest):
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Pertanyaan tidak boleh kosong.")

    if not payload.transactions:
        return AnalyticsChatResponse(
            answer="Belum ada data transaksi tersimpan untuk dianalisis. Silakan catat beberapa pemasukan atau pengeluaran di halaman Catat AI terlebih dahulu."
        )

    today_iso = resolve_today_iso(payload.today)
    stats = build_server_aggregates(payload.transactions)
    serialized = [tx.model_dump() for tx in payload.transactions]

    header = "\n".join(
        [
            f"Tanggal hari ini: {today_iso}",
            f"Total Pemasukan: {format_idr_server(stats['total_income_idr'])} ({stats['income_count']} transaksi)",
            f"Total Pengeluaran: {format_idr_server(stats['total_expense_idr'])} ({stats['expense_count']} transaksi)",
            f"Arus Kas Bersih: {format_idr_server(stats['net_cashflow_idr'])}",
        ]
    )

    client = get_gemini_client()
    config = genai_types.GenerateContentConfig(
        system_instruction="\n".join(
            [
                'Kamu adalah "Tanya Spendly", asisten analitik keuangan pribadi berbahasa Indonesia yang menjawab pertanyaan berdasarkan data transaksi milik pengguna sendiri.',
                "ATURAN KETAT:",
                "1. Jawab HANYA berdasarkan data transaksi dan ringkasan terverifikasi yang diberikan. Jangan pernah mengarang angka.",
                "2. Selalu sertakan angka Rupiah konkret (misal Rp 142.000) dan jumlah transaksi bila relevan.",
                "3. Gunakan bahasa Indonesia natural, ramah, ringkas, dan mudah dipindai.",
                '4. Jika merinci poin, gunakan awalan "- " di baris baru (maksimal 4 poin) dan hindari heading markdown (#).',
                "5. Jika kategori/sumber dana yang ditanyakan tidak tercatat, sebutkan dengan jelas bahwa nilainya Rp 0.",
            ]
        )
    )
    prompt = "\n".join(
        [
            "RINGKASAN TERVERIFIKASI SERVER:",
            header,
            json.dumps(stats, ensure_ascii=False),
            "",
            "DAFTAR TRANSAKSI PENGGUNA:",
            json.dumps(serialized, ensure_ascii=False),
            "",
            f'PERTANYAAN PENGGUNA: "{question}"',
        ]
    )

    try:
        response = generate_with_fallback(client, prompt, config)
        answer_text = (getattr(response, "text", None) or "").strip()
        if not answer_text:
            raise HTTPException(status_code=502, detail="Respons Tanya Spendly kosong.")
        return AnalyticsChatResponse(answer=answer_text)
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


# Static frontend serving & SPA fallback (used in Cloud Run single-container build)
STATIC_DIR = Path(
    os.getenv("STATIC_DIR", str(Path(__file__).resolve().parent.parent / "frontend" / "dist"))
).resolve()

if STATIC_DIR.is_dir():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Endpoint API tidak ditemukan.")

        candidate = (STATIC_DIR / full_path).resolve()
        try:
            candidate.relative_to(STATIC_DIR)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Jalur berkas tidak valid.") from exc

        if full_path and candidate.is_file():
            return FileResponse(str(candidate))

        index_file = STATIC_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build belum tersedia.")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8080"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
