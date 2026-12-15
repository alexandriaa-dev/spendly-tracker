import io
import json
import os
import re
import time
from datetime import date, datetime, timedelta, timezone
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
from PIL import Image, ImageEnhance, ImageOps, ImageStat, UnidentifiedImageError
from pydantic import BaseModel, Field, ValidationError

load_dotenv()

PRIMARY_MODEL = (os.getenv("GEMINI_MODEL") or "gemini-3-flash-preview").strip() or "gemini-3-flash-preview"
FALLBACK_MODELS = ("gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.5-flash-lite")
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
    default_funding_source: Optional[str] = None
    language: Optional[str] = "id"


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
    language: Optional[str] = "id"


class WeeklySummaryResponse(BaseModel):
    summary: str


class ChatHistoryTurn(BaseModel):
    role: str = Field(..., max_length=20)
    content: str = Field(..., max_length=4000)


class AnalyticsChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=600)
    transactions: List[ClientTransactionPayload] = Field(default_factory=list, max_length=200)
    history: List[ChatHistoryTurn] = Field(default_factory=list, max_length=24)
    today_date: Optional[str] = None
    today: Optional[str] = None
    language: Optional[str] = "id"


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


ALLOWED_FUNDING_SOURCE_VALUES = {fs.value for fs in FundingSource}


def resolve_default_funding_source(raw: Optional[str]) -> str:
    cleaned = (raw or "").strip()
    if cleaned in ALLOWED_FUNDING_SOURCE_VALUES:
        return cleaned
    return FundingSource.TUNAI.value


def resolve_language(raw: Optional[str]) -> str:
    return "en" if (raw or "").strip().lower() == "en" else "id"


def preprocess_receipt_image(raw_bytes: bytes, mime_type: str) -> tuple[bytes, str]:
    """
    Lightweight Pillow preprocessing for unclear / dim / rotated thermal receipts
    while keeping crisp digital QRIS / e-wallet / m-banking screenshots clean.
    """
    with Image.open(io.BytesIO(raw_bytes)) as opened:
        img = ImageOps.exif_transpose(opened)

        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            rgba = img.convert("RGBA")
            background = Image.new("RGB", rgba.size, (255, 255, 255))
            background.paste(rgba, mask=rgba.split()[-1])
            img = background
        elif img.mode != "RGB":
            img = img.convert("RGB")

        max_dim = 2000
        was_modified = False
        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            was_modified = True

        gray = img.convert("L")
        stat = ImageStat.Stat(gray)
        mean_luma = stat.mean[0] if stat.mean else 128.0
        stddev_luma = stat.stddev[0] if stat.stddev else 60.0

        is_dark = mean_luma < 95.0
        is_washed_out = mean_luma > 225.0
        is_low_contrast = stddev_luma < 42.0

        if is_dark or is_washed_out or is_low_contrast:
            img = ImageOps.autocontrast(img, cutoff=1)
            if is_dark:
                img = ImageEnhance.Brightness(img).enhance(1.22)
            elif is_washed_out:
                img = ImageEnhance.Brightness(img).enhance(0.94)
            img = ImageEnhance.Contrast(img).enhance(1.25)
            img = ImageEnhance.Sharpness(img).enhance(1.35)
            was_modified = True
        elif stddev_luma < 55.0:
            img = ImageEnhance.Sharpness(img).enhance(1.15)
            was_modified = True

        # Preserve original crisp screenshot bytes if untouched and already compact
        if not was_modified and len(raw_bytes) <= 2_500_000 and mime_type in ("image/jpeg", "image/png", "image/webp"):
            return raw_bytes, mime_type

        out_buf = io.BytesIO()
        img.save(out_buf, format="JPEG", quality=88, optimize=True)
        return out_buf.getvalue(), "image/jpeg"


SPENDLY_SYSTEM_GUIDE = "\n".join(
    [
        "PANDUAN FITUR & NAVIGASI APLIKASI SPENDLY (Gunakan untuk menjawab pertanyaan cara pakai atau informasi sistem):",
        "- Spendly adalah aplikasi pencatat keuangan harian pribadi yang menyimpan transaksi secara privat per akun menggunakan Supabase Auth dan Supabase PostgreSQL dengan Row Level Security (RLS), sehingga catatan setiap pengguna terisolasi dan hanya bisa diakses oleh pemilik akun.",
        "- Menu navigasi utama terdiri dari 4 halaman: Beranda, Catat Transaksi, Riwayat Transaksi, dan Analitik & Ringkasan.",
        "- Cara mencatat transaksi (halaman Catat Transaksi): tersedia 3 mode pencatatan yaitu Rekam Suara (rekam langsung lewat mikrofon atau unggah file audio), Foto Struk / Bukti Bayar (unggah atau foto struk kertas maupun screenshot QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, dan m-banking), serta Catatan Cepat (ketik bebas, bisa mencatat pemasukan dan pengeluaran sekaligus).",
        "- Tanggal otomatis: jika input tidak menyebutkan atau menampilkan tanggal secara eksplisit, Spendly otomatis menyetel tanggal transaksi ke hari ini sesuai zona waktu perangkat kamu.",
        "- Cara mengedit atau memverifikasi transaksi: buka halaman Riwayat Transaksi atau panel hasil di Catat Transaksi, klik tombol Edit atau Periksa pada baris transaksi untuk mengubah tipe (Pengeluaran/Pemasukan), item, nominal, tanggal, kategori, atau sumber dana secara langsung. Item yang kurang jelas ditandai 'Perlu Cek' dan akan menjadi 'Tinggi' setelah disimpan.",
        "- Ekspor data: buka halaman Riwayat Transaksi lalu klik tombol 'Export CSV' untuk mengunduh seluruh catatan transaksi kamu dalam format CSV yang rapi di Excel.",
        "- Pengaturan & Akun: klik kartu Profil (avatar & nama/email) di bagian bawah bilah samping desktop atau ikon avatar inisial di pojok kanan atas pada tampilan seluler. Di sana kamu bisa mengubah Username, mengubah Kata Sandi, memilih Bahasa (Bahasa Indonesia / English), memilih Tema (Terang / Gelap), memilih Sumber Dana Default, mengatur preferensi konfirmasi hapus dan ringkasan 7 hari di Beranda, serta membuka ulang Panduan Interaktif.",
        "- Keluar (Logout): tombol Keluar tersedia di bagian bawah bilah samping desktop dan di header atas pada tampilan seluler.",
    ]
)

SPENDLY_SYSTEM_GUIDE_EN = "\n".join(
    [
        "SPENDLY APP FEATURES & NAVIGATION GUIDE (Use this to answer how-to or system questions):",
        "- Spendly is a personal daily finance tracker that keeps transactions private per account via Supabase Auth and Supabase PostgreSQL with Row Level Security (RLS), ensuring each user's records are isolated and accessible only by the account owner.",
        "- The main navigation has 4 pages: Dashboard, Record Transaction, Transaction History, and Analytics & Summary.",
        "- Recording transactions (Record Transaction page): 3 input modes are available — Voice Note (record via microphone or upload audio), Receipt / Payment Proof (upload/snap paper receipts or QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, and mobile banking screenshots), and Quick Text (type casual notes with both income and expenses in one message).",
        "- Automatic dates: if an input does not mention or display an explicit date, Spendly automatically sets the transaction date to today in the user's local timezone.",
        "- Editing or verifying transactions: open Transaction History or the recent results panel on Record Transaction, click Edit or Review on a row to update type (Expense/Income), item, amount, date, category, or funding source inline. Unclear items are marked 'Needs Review' and become 'High' once saved.",
        "- Export data: open Transaction History and click 'Export CSV' to download all recorded transactions in spreadsheet-ready CSV format.",
        "- Account & Settings: click the Profile card at the bottom of the desktop sidebar or the initials avatar at the top right on mobile. There users can update their Username, change Password, switch Language (Bahasa Indonesia / English), switch Theme (Light / Dark), set a Default Funding Source, toggle delete confirmation and the 7-day summary on Dashboard, or click 'Replay Interactive Guide'.",
        "- Sign Out: available at the bottom of the desktop sidebar and in the top header on mobile.",
    ]
)


def build_system_instruction(
    today_iso: str,
    default_funding_source: str = "Tunai",
    language: str = "id",
) -> str:
    safe_default_funding = resolve_default_funding_source(default_funding_source)
    lang = resolve_language(language)
    summary_lang_rule = (
        "- Write `summary_insight` (1-2 sentences) and any optional `notes` in natural, clear, concise English without using the word 'AI'. Keep JSON enum values (`type`, `category`, `funding_source`, `confidence`) strictly in their exact required schema strings."
        if lang == "en"
        else "- Tulis `summary_insight` 1-2 kalimat bahasa Indonesia yang natural, tenang, padat, dan informatif tanpa menyebut kata 'AI'. Tulis `notes` opsional dalam bahasa Indonesia singkat."
    )
    return "\n".join(
        [
            "Kamu adalah sistem pencatat keuangan harian pribadi bernama Spendly khusus untuk pengguna di Indonesia (memahami input bahasa Indonesia maupun bahasa Inggris).",
            f"Tanggal hari ini adalah {today_iso}.",
            "ATURAN TANGGAL KETAT (WAJIB DIPATUHI):",
            f'- Jika teks, rekaman suara, atau foto struk/bukti bayar TIDAK menyebutkan atau menampilkan tanggal secara eksplisit (termasuk "tadi", "barusan", "just now", atau tanpa keterangan hari), WAJIB isi has_explicit_date = false dan date = "{today_iso}". JANGAN mengarang atau menebak tanggal lain.',
            f'- Isi has_explicit_date = true HANYA jika tanggal spesifik atau waktu relatif lampau ("kemarin", "yesterday", "2 hari lalu", "2 days ago") benar-benar disebut eksplisit atau tercetak jelas di struk/screenshot; jika relatif, hitung mundur akurat dari {today_iso}.',
            "Tugasmu: Ekstrak SEMUA transaksi (baik Pengeluaran maupun Pemasukan) dari input (rekaman suara, foto struk kertas, screenshot bukti bayar digital, atau catatan teks bebas) menjadi JSON terstruktur sesuai skema.",
            "ATURAN TIPE TRANSAKSI (type):",
            '- WAJIB "Pengeluaran" atau "Pemasukan". Satu kalimat dapat mengandung pemasukan dan pengeluaran sekaligus.',
            '- Kategori Pengeluaran: "Makanan & Minuman", "Transportasi", "Belanja Harian", "Tagihan & Utilitas", "Hiburan & Gaya Hidup", "Produktivitas & Lainnya".',
            '- Kategori Pemasukan: "Gaji & Freelance", "Kiriman & Uang Saku", "Penjualan & Bisnis", "Lainnya".',
            "ATURAN SUMBER DANA (funding_source):",
            '- WAJIB salah satu dari: "Tunai", "QRIS / E-Wallet", "Transfer Bank", "Kartu Debit/Kredit".',
            f'- Inferensi dari konteks: cash/tunai/parkir/warung tanpa disebut e-wallet -> "Tunai"; QRIS/GoPay/OVO/DANA/ShopeePay -> "QRIS / E-Wallet"; BCA/Mandiri/BRI/BNI/SeaBank/transfer/m-banking -> "Transfer Bank"; kartu debit/kredit/EDC/card -> "Kartu Debit/Kredit". Jika metode pembayaran tidak disebutkan dan tidak ada petunjuk konteks, gunakan default "{safe_default_funding}".',
            "Pahami istilah harga & slang uang Indonesia secara akurat:",
            '- "rb", "ribu", "k" = x1.000 (contoh: 18rb = 18000, 35k = 35000)',
            '- "seceng" = 1000, "goceng" = 5000, "ceban" = 10000, "noban" = 20000, "gocap" = 50000',
            '- "jt", "juta", "m" = x1.000.000, "setengah juta" = 500000',
            '- Untuk foto struk kertas (termasuk struk termal yang kusut, pudar, agak gelap, atau terpotong): ekstrak item belanja atau total transaksi secara hati-hati tanpa menghitung ganda subtotal dan grand total. Jika ada angka/baris yang meragukan, jangan menebak asal; setel confidence ke "Perlu Cek" dan tulis bagian mana yang perlu dicek di notes.',
            "- Untuk screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking): deteksi merchant/penerima, tanggal, metode pembayaran (funding_source), tipe transaksi, dan pisahkan/catat biaya admin bila tertera terpisah.",
            '- Untuk rekaman suara di lingkungan bising atau ucapan ragu-ragu: abaikan suara latar/obrolan sekitar, pahami koreksi diri pembicara (misalnya "eh bukan 20 ribu, maksudnya 25 ribu" -> gunakan nominal akhir 25000), dan setel confidence ke "Perlu Cek" beserta catatan singkat jika nominal terdengar samar.',
            summary_lang_rule,
        ]
    )


def _empty_period_summary() -> Dict[str, int]:
    return {
        "income_idr": 0,
        "expense_idr": 0,
        "net_cashflow_idr": 0,
        "income_count": 0,
        "expense_count": 0,
        "transaction_count": 0,
    }


def _accumulate_period(target: Dict[str, int], tx: ClientTransactionPayload) -> None:
    tx_type = "Pemasukan" if tx.type == "Pemasukan" else "Pengeluaran"
    target["transaction_count"] += 1
    if tx_type == "Pemasukan":
        target["income_idr"] += tx.amount_idr
        target["income_count"] += 1
    else:
        target["expense_idr"] += tx.amount_idr
        target["expense_count"] += 1
    target["net_cashflow_idr"] = target["income_idr"] - target["expense_idr"]


def build_live_account_state(
    transactions: List[ClientTransactionPayload],
    today_iso: str,
) -> Dict:
    try:
        today_dt = date.fromisoformat(today_iso)
    except ValueError:
        today_dt = date.today()
        today_iso = today_dt.isoformat()
    start_7d = (today_dt - timedelta(days=6)).isoformat()

    all_time = _empty_period_summary()
    today_summary = _empty_period_summary()
    last_7_days_core = _empty_period_summary()

    expense_by_category: Dict[str, int] = {}
    income_by_category: Dict[str, int] = {}
    by_funding_source: Dict[str, Dict[str, int]] = {}

    for tx in transactions:
        tx_type = "Pemasukan" if tx.type == "Pemasukan" else "Pengeluaran"
        tx_date = (tx.date or "").strip()
        _accumulate_period(all_time, tx)
        if tx_date == today_iso:
            _accumulate_period(today_summary, tx)
        if start_7d <= tx_date <= today_iso:
            _accumulate_period(last_7_days_core, tx)

        fs = tx.funding_source or "Tunai"
        if fs not in by_funding_source:
            by_funding_source[fs] = {"count": 0, "expense": 0, "income": 0}
        by_funding_source[fs]["count"] += 1

        if tx_type == "Pemasukan":
            income_by_category[tx.category] = income_by_category.get(tx.category, 0) + tx.amount_idr
            by_funding_source[fs]["income"] += tx.amount_idr
        else:
            expense_by_category[tx.category] = expense_by_category.get(tx.category, 0) + tx.amount_idr
            by_funding_source[fs]["expense"] += tx.amount_idr

    return {
        "has_transactions": len(transactions) > 0,
        "total_transaction_count": len(transactions),
        "today_date": today_iso,
        "all_time": all_time,
        "today": today_summary,
        "last_7_days": {
            "start_date": start_7d,
            "end_date": today_iso,
            **last_7_days_core,
        },
        "expense_by_category": expense_by_category,
        "income_by_category": income_by_category,
        "by_funding_source": by_funding_source,
    }


def sanitize_chat_history(raw_history: List[ChatHistoryTurn], max_messages: int = 12) -> List[Dict[str, str]]:
    """
    Sanitize chat history and enforce strictly alternating user -> assistant pairs
    so Gemini multi-turn contents never receive consecutive or unpaired user turns.
    """
    normalized: List[Dict[str, str]] = []
    for item in raw_history:
        raw_role = (item.role or "").strip().lower()
        if raw_role in ("assistant", "model"):
            role = "assistant"
        elif raw_role == "user":
            role = "user"
        else:
            continue
        content = (item.content or "").strip()
        if not content:
            continue
        turn = {"role": role, "content": content[:2000]}
        if not normalized:
            if role == "user":
                normalized.append(turn)
        elif normalized[-1]["role"] == role:
            # Replace consecutive same-role turn (e.g., broken/retried user turn) to preserve alternation
            normalized[-1] = turn
        else:
            normalized.append(turn)

    # Drop any trailing unpaired user message because the new user question is appended right after
    if normalized and normalized[-1]["role"] == "user":
        normalized.pop()

    if max_messages <= 0:
        return []
    # Keep even slice from the end so history always starts with a 'user' turn
    sliced = normalized[-max_messages:]
    if sliced and sliced[0]["role"] == "assistant":
        sliced = sliced[1:]
    return sliced


def build_server_aggregates(transactions: List[ClientTransactionPayload]) -> Dict:
    state = build_live_account_state(transactions, date.today().isoformat())
    return {
        "total_transactions": state["total_transaction_count"],
        "total_income_idr": state["all_time"]["income_idr"],
        "total_expense_idr": state["all_time"]["expense_idr"],
        "net_cashflow_idr": state["all_time"]["net_cashflow_idr"],
        "income_count": state["all_time"]["income_count"],
        "expense_count": state["all_time"]["expense_count"],
        "expense_by_category": state["expense_by_category"],
        "income_by_category": state["income_by_category"],
        "by_funding_source": state["by_funding_source"],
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


def _deduplicate_models(models: List[str]) -> List[str]:
    seen = set()
    ordered: List[str] = []
    for name in models:
        cleaned = (name or "").strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            ordered.append(cleaned)
    return ordered


def _build_model_config(
    model_name: str,
    base_kwargs: Dict,
    temperature: Optional[float] = None,
    thinking_budget: Optional[int] = None,
    include_thinking: bool = True,
) -> genai_types.GenerateContentConfig:
    kwargs = dict(base_kwargs)
    is_gemini_4 = model_name.lower().startswith("gemini-4")

    if is_gemini_4:
        # Gemini 4 models reject custom temperature and thinking_budget; use thinking_level instead
        if include_thinking and thinking_budget and thinking_budget > 0:
            try:
                kwargs["thinking_config"] = genai_types.ThinkingConfig(thinking_level="MEDIUM")
            except (TypeError, ValueError) as cfg_exc:
                print(
                    f"[Spendly Gemini] Skipping ThinkingConfig(thinking_level) on {model_name}: {cfg_exc}",
                    flush=True,
                )
    else:
        if temperature is not None:
            kwargs["temperature"] = temperature
        if include_thinking and thinking_budget is not None and thinking_budget > 0:
            try:
                kwargs["thinking_config"] = genai_types.ThinkingConfig(thinking_budget=thinking_budget)
            except (TypeError, ValueError) as cfg_exc:
                print(
                    f"[Spendly Gemini] Skipping ThinkingConfig(thinking_budget) on {model_name}: {cfg_exc}",
                    flush=True,
                )

    return genai_types.GenerateContentConfig(**kwargs)


def generate_with_fallback(
    client: genai.Client,
    contents,
    base_config_kwargs: Dict,
    *,
    temperature: Optional[float] = 0.2,
    thinking_budget: Optional[int] = 1024,
):
    last_exc: Optional[Exception] = None
    model_chain = _deduplicate_models([PRIMARY_MODEL, *FALLBACK_MODELS])
    for model_idx, model_name in enumerate(model_chain):
        # Give primary standard Flash model up to 3 attempts with backoff before failing over
        max_attempts = 3 if model_idx == 0 else 2
        backoff_delays = (1.0, 2.2)
        thinking_modes = (True, False) if (thinking_budget and thinking_budget > 0) else (False,)
        for include_thinking in thinking_modes:
            should_move_to_next_model = False
            for attempt in range(max_attempts):
                try:
                    config = _build_model_config(
                        model_name,
                        base_config_kwargs,
                        temperature=temperature,
                        thinking_budget=thinking_budget,
                        include_thinking=include_thinking,
                    )
                    return client.models.generate_content(
                        model=model_name,
                        contents=contents,
                        config=config,
                    )
                except (genai_errors.APIError, Exception) as exc:
                    last_exc = exc
                    print(
                        f"[Spendly Gemini Error] model={model_name} include_thinking={include_thinking} "
                        f"attempt={attempt + 1}/{max_attempts} exc={type(exc).__name__}: {exc}",
                        flush=True,
                    )
                    msg = str(exc).lower()
                    is_unsupported_param_error = include_thinking and (
                        "thinking" in msg
                        or "budget" in msg
                        or "level" in msg
                        or "unknown name" in msg
                        or "invalid_argument" in msg
                        or "not supported" in msg
                        or "400" in msg
                    )
                    is_transient = (
                        "503" in msg
                        or "unavailable" in msg
                        or "high demand" in msg
                        or "429" in msg
                        or "overloaded" in msg
                    )
                    is_model_unavailable = "404" in msg or "not_found" in msg

                    if is_unsupported_param_error:
                        print(
                            f"[Spendly Gemini] Retrying model={model_name} without thinking_config...",
                            flush=True,
                        )
                        break
                    if is_model_unavailable:
                        should_move_to_next_model = True
                        break
                    if is_transient and attempt < max_attempts - 1:
                        delay = backoff_delays[min(attempt, len(backoff_delays) - 1)]
                        time.sleep(delay)
                        continue
                    if is_transient:
                        should_move_to_next_model = True
                        break
                    raise
            if should_move_to_next_model:
                break
    if last_exc:
        raise last_exc
    raise RuntimeError("No Gemini model succeeded")


def generate_expense_structured(
    client: genai.Client,
    contents,
    today_iso: str,
    default_funding_source: str = "Tunai",
    language: str = "id",
):
    base_kwargs = {
        "system_instruction": build_system_instruction(today_iso, default_funding_source, language),
        "response_mime_type": "application/json",
        "response_schema": ExpenseExtractionResult,
    }
    return generate_with_fallback(
        client,
        contents,
        base_kwargs,
        temperature=0.15,
        thinking_budget=0,
    )


def handle_gemini_exception(exc: Exception) -> HTTPException:
    if isinstance(exc, HTTPException):
        return exc

    print(f"[Spendly Gemini Unhandled] {type(exc).__name__}: {exc}", flush=True)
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
    lang = resolve_language(payload.language)
    cleaned_text = payload.text.strip()
    if not cleaned_text:
        raise HTTPException(
            status_code=400,
            detail="Transaction note cannot be empty." if lang == "en" else "Catatan transaksi tidak boleh kosong.",
        )

    today_iso = resolve_today_iso(payload.today)
    default_funding = resolve_default_funding_source(payload.default_funding_source)
    client = get_gemini_client()

    try:
        response = generate_expense_structured(
            client,
            f'Catatan transaksi pengguna (pisahkan setiap item Pengeluaran maupun Pemasukan dan tentukan funding_source secara tepat; gunakan "{default_funding}" bila metode bayar tidak disebut):\n"{cleaned_text}"',
            today_iso,
            default_funding,
            lang,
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
    default_funding_source: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default="id"),
):
    lang = resolve_language(language)
    mime_type = normalize_image_mime(file.content_type, file.filename)
    if not mime_type:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported image format. Use JPG, JPEG, PNG, or WEBP."
                if lang == "en"
                else "Format gambar tidak didukung. Gunakan file JPG, JPEG, PNG, atau WEBP."
            ),
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail="Receipt image file is empty." if lang == "en" else "File foto struk/bukti bayar kosong.",
        )
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Image size exceeds the 10 MB limit." if lang == "en" else "Ukuran gambar terlalu besar (maksimal 10 MB).",
        )

    try:
        processed_bytes, processed_mime = preprocess_receipt_image(raw_bytes, mime_type)
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail=(
                "Uploaded file is not a valid image. Please pick a clear receipt photo."
                if lang == "en"
                else "File yang diunggah bukan gambar valid atau rusak. Pilih gambar yang jelas."
            ),
        ) from exc

    today_iso = resolve_today_iso(today)
    default_funding = resolve_default_funding_source(default_funding_source)
    safe_note = (note or "").strip()[:500]
    base_prompt = (
        "Baca dan ekstrak semua transaksi dari gambar ini (baik struk kertas belanja/restoran yang mungkin pudar, kusut, atau agak gelap maupun screenshot bukti bayar digital QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, atau m-banking BCA/Mandiri/BRI/BNI). "
        f'Deteksi merchant/penerima, tanggal, tipe (Pengeluaran atau Pemasukan), metode pembayaran (funding_source, default "{default_funding}" jika tidak tampak), serta pisahkan atau catat biaya admin bila tertera terpisah. '
        'Jika ada bagian struk buram, terlipat, pudar, atau angka meragukan, jangan menebak asal—simpulkan total dengan hati-hati, tandai confidence "Perlu Cek", dan tulis catatan singkat yang membantu di notes.'
    )
    prompt = f'{base_prompt}\nCatatan tambahan pengguna: "{safe_note}".' if safe_note else base_prompt

    client = get_gemini_client()
    try:
        response = generate_expense_structured(
            client,
            [
                genai_types.Part.from_bytes(data=processed_bytes, mime_type=processed_mime),
                prompt,
            ],
            today_iso,
            default_funding,
            lang,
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
    default_funding_source: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default="id"),
):
    lang = resolve_language(language)
    mime_type = normalize_audio_mime(file.content_type, file.filename)
    if not mime_type:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported audio format. Use WEBM, WAV, MP3, M4A, or OGG."
                if lang == "en"
                else "Format audio tidak didukung. Gunakan file WEBM, WAV, MP3, M4A, atau OGG."
            ),
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty." if lang == "en" else "File audio kosong.",
        )
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Audio size exceeds the 10 MB limit." if lang == "en" else "Ukuran file audio terlalu besar (maksimal 10 MB).",
        )

    today_iso = resolve_today_iso(today)
    default_funding = resolve_default_funding_source(default_funding_source)
    client = get_gemini_client()

    try:
        response = generate_expense_structured(
            client,
            [
                genai_types.Part.from_bytes(data=raw_bytes, mime_type=mime_type),
                (
                    "Dengarkan rekaman suara ini dengan fokus pada pembicara utama dan abaikan kebisingan latar atau obrolan sekitar. "
                    f'Pecah setiap item Pengeluaran maupun Pemasukan menjadi entri terpisah, inferensikan funding_source dari konteks (gunakan "{default_funding}" bila tidak disebut), '
                    "konversi istilah slang harga Indonesia (ceban, goceng, noban, gocap, 25k, 25rb, setengah juta) ke Rupiah, "
                    'dan pahami koreksi diri bila pembicara meralat nominal (contoh: "eh bukan 20 ribu, maksudnya 25 ribu" -> catat 25000). '
                    'Jika ada nominal atau kata yang samar karena bising, jangan menebak asal—tandai confidence "Perlu Cek" dengan catatan singkat di notes.'
                ),
            ],
            today_iso,
            default_funding,
            lang,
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
    lang = resolve_language(payload.language)
    if not payload.transactions:
        return WeeklySummaryResponse(
            summary=(
                "No transactions recorded in the last 7 days yet. Add income or expenses from Record Transaction so Spendly can summarize your weekly cashflow."
                if lang == "en"
                else "Belum ada transaksi dalam 7 hari terakhir. Mulai catat pemasukan atau pengeluaran lewat menu Catat Transaksi agar Spendly bisa merangkum arus kas mingguan kamu."
            )
        )

    start_date = resolve_today_iso(payload.startDate)
    end_date = resolve_today_iso(payload.endDate)
    stats = build_server_aggregates(payload.transactions)
    serialized = [tx.model_dump() for tx in payload.transactions]

    client = get_gemini_client()
    if lang == "en":
        system_instruction = (
            "You are Spendly's personal finance analyst. Reply in natural, concise, professional English, "
            "without markdown symbols (*, #, -), without mentioning the word 'AI', and always use the exact Rupiah amounts from the verified summary provided."
        )
        closing_instruction = (
            "Write exactly 2 natural English sentences comparing income vs expenses over the last 7 days, "
            "highlighting the top spending category and most used funding source, with no markdown or bullets."
        )
    else:
        system_instruction = (
            "Kamu adalah analis keuangan pribadi Spendly. Jawab dalam bahasa Indonesia natural, ringkas, dan ramah "
            "dengan sapaan konsisten 'kamu' (jangan gunakan 'Anda'), tanpa simbol markdown (*, #, -), tanpa menyebut kata 'AI', "
            "dan selalu gunakan angka Rupiah tepat sesuai data terverifikasi yang diberikan."
        )
        closing_instruction = (
            "Tulis tepat 2 kalimat bahasa Indonesia natural (pakai sapaan 'kamu') yang membandingkan pemasukan vs pengeluaran 7 hari terakhir, "
            "menyoroti kategori pengeluaran terbesar serta sumber dana paling sering dipakai, tanpa markdown atau bullet."
        )

    prompt = "\n\n".join(
        [
            f"Periode 7 hari terakhir / Last 7 days: {start_date} - {end_date}.",
            "Verified numeric aggregates (MUST use exact values):",
            json.dumps(stats, ensure_ascii=False),
            "Transactions in last 7 days:",
            json.dumps(serialized, ensure_ascii=False),
            closing_instruction,
        ]
    )

    try:
        response = generate_with_fallback(
            client,
            prompt,
            {"system_instruction": system_instruction},
            temperature=0.2,
            thinking_budget=512,
        )
        summary_text = re.sub(r"\s+", " ", (getattr(response, "text", None) or "").strip())
        if not summary_text:
            raise HTTPException(
                status_code=502,
                detail="Weekly summary response was empty." if lang == "en" else "Respons ringkasan mingguan kosong.",
            )
        return WeeklySummaryResponse(summary=summary_text)
    except (genai_errors.APIError, Exception) as exc:
        raise handle_gemini_exception(exc) from exc


@app.post("/api/chat/analytics", response_model=AnalyticsChatResponse)
async def chat_analytics(payload: AnalyticsChatRequest):
    lang = resolve_language(payload.language)
    question = payload.question.strip()
    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty." if lang == "en" else "Pertanyaan tidak boleh kosong.",
        )

    today_iso = resolve_today_iso(payload.today_date or payload.today)
    live_state = build_live_account_state(payload.transactions, today_iso)
    serialized = [tx.model_dump() for tx in payload.transactions]
    sanitized_history = sanitize_chat_history(payload.history, max_messages=12)
    has_prior_turns = len(sanitized_history) > 0

    live_state_summary = "\n".join(
        [
            f"has_transactions: {str(live_state['has_transactions']).lower()}",
            f"total_transaction_count: {live_state['total_transaction_count']}",
            f"today_date: {live_state['today_date']}",
            f"all_time: income={format_idr_server(live_state['all_time']['income_idr'])} ({live_state['all_time']['income_count']} tx), expense={format_idr_server(live_state['all_time']['expense_idr'])} ({live_state['all_time']['expense_count']} tx), net={format_idr_server(live_state['all_time']['net_cashflow_idr'])}",
            f"today ({live_state['today_date']}): income={format_idr_server(live_state['today']['income_idr'])}, expense={format_idr_server(live_state['today']['expense_idr'])}, net={format_idr_server(live_state['today']['net_cashflow_idr'])} ({live_state['today']['transaction_count']} tx)",
            f"last_7_days ({live_state['last_7_days']['start_date']}..{live_state['last_7_days']['end_date']}): income={format_idr_server(live_state['last_7_days']['income_idr'])}, expense={format_idr_server(live_state['last_7_days']['expense_idr'])}, net={format_idr_server(live_state['last_7_days']['net_cashflow_idr'])} ({live_state['last_7_days']['transaction_count']} tx)",
            f"conversation_prior_turns: {len(sanitized_history)}",
        ]
    )

    client = get_gemini_client()
    if lang == "en":
        system_instruction = "\n".join(
            [
                'You are "Ask Spendly", a helpful personal finance assistant inside Spendly.',
                "You help with two areas:",
                "A. Answering questions about the user's real financial records (expenses, income, categories, funding sources, today vs last 7 days vs all-time).",
                "B. Answering questions about how to use Spendly's features, settings, privacy/security, and navigation.",
                "",
                "LIVE_ACCOUNT_STATE (VERIFIED SERVER SOURCE OF TRUTH — NEVER CONTRADICT THIS):",
                live_state_summary,
                json.dumps(live_state, ensure_ascii=False),
                "",
                "USER_TRANSACTIONS (up to 200 latest real records):",
                json.dumps(serialized, ensure_ascii=False),
                "",
                SPENDLY_SYSTEM_GUIDE_EN,
                "",
                "INTERNAL VERIFICATION PROTOCOL (ALWAYS FOLLOW SILENTLY BEFORE WRITING YOUR ANSWER):",
                "1. Check LIVE_ACCOUNT_STATE first (`has_transactions`, `total_transaction_count`, `today`, `last_7_days`, `all_time`, categories, funding sources).",
                "2. Read any prior turns in the conversation history carefully so follow-ups and clarifications stay in context.",
                "3. Cross-check every Rupiah amount, date, and transaction count against LIVE_ACCOUNT_STATE and USER_TRANSACTIONS. Never invent numbers.",
                "",
                "HARD RULES:",
                "1. STATE HONESTY: If `has_transactions` is true (`total_transaction_count > 0`), NEVER claim the user's account is empty, clean, or has no transactions—not even when answering general how-to questions. If `has_transactions` is false (`0` transactions), clearly state no transactions are recorded yet (Rp 0) and point them to Record Transaction.",
                "2. FOLLOW-UPS & MEMORY: Use the conversation history naturally. If the user asks a follow-up (e.g. 'what about QRIS only?', 'can you clarify what you meant?'), directly connect to the prior turn. If an earlier reply was unclear or inaccurate, briefly acknowledge and clarify it.",
                "3. NO REPEATED GREETINGS: Never start with 'Hello!', 'Hi!', or any greeting when `conversation_prior_turns > 0`. Even on the first turn, skip robotic greetings and answer directly.",
                "4. TONE & FORMATTING: Use clear, natural, concise modern fintech English with minimal 'AI' buzzwords. Include concrete Rupiah amounts (e.g. Rp 142.000) for finance answers. For lists, use '- ' per line (max 5 items) and avoid markdown headings (#).",
                "5. If a queried category or funding source has no records, clearly state its total is Rp 0.",
            ]
        )
    else:
        system_instruction = "\n".join(
            [
                'Kamu adalah "Tanya Spendly", asisten keuangan pribadi di dalam aplikasi Spendly.',
                "Kamu membantu dua hal:",
                "A. Menjawab pertanyaan tentang data keuangan pribadi pengguna (pengeluaran, pemasukan, kategori, sumber dana, hari ini, 7 hari terakhir, dan total keseluruhan).",
                "B. Menjawab pertanyaan tentang cara pakai, fitur, pengaturan, keamanan, dan navigasi aplikasi Spendly.",
                "",
                "LIVE_ACCOUNT_STATE (SUMBER KEBENARAN TERVERIFIKASI SERVER — DILARANG KERAS BERTENTANGAN DENGAN DATA INI):",
                live_state_summary,
                json.dumps(live_state, ensure_ascii=False),
                "",
                "USER_TRANSACTIONS (maksimal 200 transaksi nyata terbaru):",
                json.dumps(serialized, ensure_ascii=False),
                "",
                SPENDLY_SYSTEM_GUIDE,
                "",
                "PROTOKOL VERIFIKASI INTERNAL (WAJIB DILAKUKAN SEBELUM MENULIS JAWABAN):",
                "1. Cek LIVE_ACCOUNT_STATE terlebih dahulu (`has_transactions`, `total_transaction_count`, `today`, `last_7_days`, `all_time`, kategori, sumber dana).",
                "2. Baca percakapan sebelumnya pada riwayat sesi dengan teliti agar pertanyaan lanjutan atau klarifikasi dijawab tepat sasaran.",
                "3. Cocokkan setiap nominal Rupiah, tanggal, dan jumlah transaksi dengan LIVE_ACCOUNT_STATE dan USER_TRANSACTIONS. Jangan pernah mengarang angka.",
                "",
                "ATURAN WAJIB:",
                "1. KEJUJURAN STATUS DATA: Jika `has_transactions` bernilai true (`total_transaction_count > 0`), DILARANG KERAS menyebut data pengguna kosong, 'masih bersih', atau belum ada transaksi—bahkan saat menjawab pertanyaan cara pakai umum. Sebaliknya, jika `has_transactions` bernilai false (0 transaksi), sampaikan dengan jelas bahwa belum ada transaksi tercatat (Rp 0) dan arahkan ke menu Catat Transaksi.",
                "2. MEMORI SESI & PERTANYAAN LANJUTAN: Manfaatkan riwayat percakapan saat ini secara alami. Jika pengguna menanyakan lanjutan atau klarifikasi (misal 'maksudnya dataku masih bersih?', 'rinciannya?', 'kalau yang QRIS saja?'), jawab langsung menyambung konteks balasan sebelumnya. Jika jawaban sebelumnya terasa kurang jelas atau keliru, akui singkat lalu luruskan dengan ramah.",
                "3. TANPA SAPAAN BERULANG: JANGAN pernah mengulang sapaan seperti 'Halo!', 'Hai!', atau 'Selamat pagi/siang/sore/malam' ketika `conversation_prior_turns > 0`. Bahkan pada pertanyaan pertama, langsung jawab ke intinya tanpa sapaan robotik.",
                "4. KONSISTENSI GAYA BAHASA ('kamu'): WAJIB gunakan sapaan ramah semi-kasual 'kamu' secara konsisten di seluruh jawaban (contoh: 'kamu', 'catatanmu', 'pengeluaranmu', 'akunmu'). JANGAN pernah memakai kata 'Anda' atau mencampur 'Anda' dan 'kamu'. Hindari buzzword 'AI' yang berlebihan.",
                "5. FORMAT RAPI: Selalu sertakan angka Rupiah konkret (contoh: Rp 142.000) dan jumlah transaksi untuk pertanyaan keuangan. Jika merinci poin/langkah, gunakan awalan '- ' di baris baru (maksimal 5 poin) dan hindari heading markdown (#).",
                "6. Jika kategori atau sumber dana yang ditanyakan tidak memiliki transaksi, sebutkan dengan jelas bahwa totalnya Rp 0.",
            ]
        )

    contents: List[genai_types.Content] = []
    for turn in sanitized_history:
        gemini_role = "model" if turn["role"] == "assistant" else "user"
        contents.append(
            genai_types.Content(
                role=gemini_role,
                parts=[genai_types.Part.from_text(text=turn["content"])],
            )
        )
    contents.append(
        genai_types.Content(
            role="user",
            parts=[genai_types.Part.from_text(text=question)],
        )
    )

    try:
        response = generate_with_fallback(
            client,
            contents,
            {"system_instruction": system_instruction},
            temperature=0.2 if has_prior_turns else 0.15,
            thinking_budget=1024,
        )
        answer_text = (getattr(response, "text", None) or "").strip()
        if not answer_text:
            raise HTTPException(
                status_code=502,
                detail="Ask Spendly response was empty." if lang == "en" else "Respons Tanya Spendly kosong.",
            )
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
