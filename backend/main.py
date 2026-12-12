import io
import json
import os
import re
from datetime import date, datetime, timezone
from enum import Enum
from pathlib import Path
from typing import List, Optional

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


class ExpenseCategory(str, Enum):
    MAKANAN_MINUMAN = "Makanan & Minuman"
    TRANSPORTASI = "Transportasi"
    BELANJA_HARIAN = "Belanja Harian"
    TAGIHAN_UTILITAS = "Tagihan & Utilitas"
    HIBURAN_GAYA_HIDUP = "Hiburan & Gaya Hidup"
    PRODUKTIVITAS_LAINNYA = "Produktivitas & Lainnya"


class ConfidenceLevel(str, Enum):
    TINGGI = "Tinggi"
    SEDANG = "Sedang"
    PERLU_CEK = "Perlu Cek"


class ExtractedTransaction(BaseModel):
    item: str = Field(
        ...,
        description="Nama item atau deskripsi singkat pengeluaran dalam bahasa Indonesia.",
    )
    category: ExpenseCategory = Field(
        ...,
        description="Kategori pengeluaran sesuai daftar enum yang ditentukan.",
    )
    amount_idr: int = Field(
        ...,
        ge=0,
        description="Nominal pengeluaran dalam Rupiah (bilangan bulat positif).",
    )
    date: str = Field(
        ...,
        description="Tanggal transaksi format YYYY-MM-DD (default hari ini jika tidak disebut).",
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
        description="Daftar seluruh transaksi pengeluaran yang diekstrak dari input.",
    )
    summary_insight: str = Field(
        ...,
        description="Ringkasan singkat 1-2 kalimat bahasa Indonesia tentang pola pengeluaran.",
    )


class AnalyzeTextRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    today: Optional[str] = None


class AnalyzeApiResponse(BaseModel):
    transactions: List[ExtractedTransaction]
    summary_insight: str
    source: str


def resolve_today_iso(raw_today: Optional[str]) -> str:
    if raw_today and re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_today.strip()):
        return raw_today.strip()
    return date.today().isoformat()


def build_system_instruction(today_iso: str) -> str:
    return "\n".join(
        [
            "Kamu adalah asisten pencatat pengeluaran harian pribadi bernama Spendly khusus untuk pengguna di Indonesia.",
            f"Tanggal hari ini adalah {today_iso}. Gunakan tanggal ini sebagai default format YYYY-MM-DD jika pengguna atau struk tidak menyebutkan tanggal.",
            "Tugasmu: Ekstrak SEMUA transaksi pengeluaran dari input (rekaman suara bahasa Indonesia santai, foto struk belanja/restoran, atau catatan teks bebas) menjadi JSON terstruktur sesuai skema.",
            "Pahami istilah harga & slang uang Indonesia secara akurat:",
            '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
            '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000',
            '- "jt", "juta" = x1.000.000, "setengah juta" = 500000',
            '- Pecah beberapa pengeluaran dalam satu kalimat menjadi entri terpisah (contoh: "ayam geprek 18rb, es teh goceng, parkir 2rb" -> 3 transaksi).',
            "- Untuk foto struk: ekstrak item belanja atau total transaksi secara akurat tanpa menghitung ganda subtotal dan grand total.",
            '- Kategori WAJIB salah satu dari: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
            '- Setel confidence ke "Perlu Cek" apabila foto struk buram/terpotong, suara kurang jelas, atau nominal ambigu, dan tulis alasan singkat di notes.',
            "- Tulis summary_insight 1-2 kalimat bahasa Indonesia yang padat dan informatif.",
        ]
    )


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


def generate_expense_structured(client: genai.Client, contents, today_iso: str):
    config = genai_types.GenerateContentConfig(
        system_instruction=build_system_instruction(today_iso),
        response_mime_type="application/json",
        response_schema=ExpenseExtractionResult,
    )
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
        detail="Terjadi kendala saat menganalisis pengeluaran dengan Gemini API. Silakan coba kembali.",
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
    version="1.0.0",
)

# Restrict CORS to local Vite dev origins when running separately; same-origin on Cloud Run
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
            detail="Catatan pengeluaran tidak boleh kosong.",
        )

    today_iso = resolve_today_iso(payload.today)
    client = get_gemini_client()

    try:
        response = generate_expense_structured(
            client,
            f'Catatan pengeluaran pengguna:\n"{cleaned_text}"',
            today_iso,
        )
        extracted = parse_structured_response(response)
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
        raise HTTPException(status_code=400, detail="File foto struk kosong.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Ukuran gambar struk terlalu besar (maksimal 10 MB).",
        )

    # Validate actual image bytes using Pillow
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail="File yang diunggah bukan gambar valid atau rusak. Pilih foto struk yang jelas.",
        ) from exc

    today_iso = resolve_today_iso(today)
    safe_note = (note or "").strip()[:500]
    prompt = (
        f'Baca dan ekstrak semua item pengeluaran dari foto struk ini. Catatan tambahan pengguna: "{safe_note}". '
        'Tandai confidence "Perlu Cek" bila tulisan atau angka tampak buram.'
        if safe_note
        else 'Baca dan ekstrak semua item pengeluaran dari foto struk ini secara akurat. Tandai confidence "Perlu Cek" bila tulisan atau angka buram.'
    )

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
        extracted = parse_structured_response(response)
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
                    "Dengarkan rekaman suara bahasa Indonesia ini, pecah setiap item pengeluaran menjadi entri terpisah, "
                    "konversi istilah slang harga (rb, goceng, ceban, dll) ke Rupiah, "
                    'dan tandai confidence "Perlu Cek" jika audio kurang jelas.'
                ),
            ],
            today_iso,
        )
        extracted = parse_structured_response(response)
        return AnalyzeApiResponse(
            transactions=extracted.transactions,
            summary_insight=extracted.summary_insight,
            source="Suara",
        )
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
