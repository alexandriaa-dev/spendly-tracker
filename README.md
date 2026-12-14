# 💸 Spendly — Multimodal AI Daily Expense Tracker

> Catat pemasukan & pengeluaran harian Indonesia—dari jajan warung, parkir tunai, struk kertas, hingga screenshot QRIS, e-wallet, dan m-banking—dalam hitungan detik bertenaga Google Gemini dan tersinkronisasi aman per akun menggunakan Supabase Auth & PostgreSQL.

![Google Gemini](https://img.shields.io/badge/Google%20Gemini-Multimodal%20AI-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20PostgreSQL%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Google Cloud Run](https://img.shields.io/badge/Google%20Cloud%20Run-Ready-4285F4?style=flat-square&logo=googlecloud&logoColor=white)
![React](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind%20CSS-0EA5E9?style=flat-square&logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.11-009688?style=flat-square&logo=fastapi&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)

---

## 🔗 Live Links

- 🔗 **Live App (Google Cloud Run):** `[MASUKKAN_URL_CLOUD_RUN_ANDA]`
- 🎥 **Video Demo (Max 2 Menit):** `[MASUKKAN_URL_VIDEO_DEMO_ANDA]`

---

## 🎓 Akun Demo untuk Juri

Untuk memudahkan pengujian langsung tanpa perlu membuat akun baru, juri dapat masuk melalui formulir **Masuk** menggunakan kredensial berikut:

| Bidang | Nilai |
| :--- | :--- |
| **Email Demo** | `user@gmail.com` |
| **Kata Sandi** | `user1234` |

> **Verifikasi Isolasi Data Multi-Akun (RLS):** Akun demo otomatis memuat 9 data transaksi contoh realistis lintas 7 hari terakhir apabila kosong. Juri dapat mengklik **Keluar (Logout)** lalu mendaftarkan akun kedua di tab **Daftar Akun** untuk memastikan setiap pengguna memiliki ruang data yang benar-benar bersih dan terisolasi secara ketat melalui **Supabase Row Level Security (RLS)**.

---

## 🎯 Masalah & Solusi

### Masalah
Banyak mahasiswa, pekerja muda, freelancer, hingga pelaku UMKM di Indonesia berhenti mencatat keuangan harian karena formulir manual terlalu melelahkan. Transaksi harian terpecah di berbagai kanal: belanja retail berstruk cetak, pembayaran digital (QRIS, GoPay, OVO, DANA, ShopeePay, m-banking), serta transaksi tunai informal (warung makan, es teh, parkir, pasar) tanpa bukti fisik.

### Solusi Spendly
**Spendly** menghadirkan pencatatan pemasukan & pengeluaran **tanpa formulir manual yang melelahkan** melalui 3 mode input multimodal bertenaga **Google Gemini** dengan **Structured JSON Outputs**, lengkap dengan **sinkronisasi cloud per akun berbasis Supabase Auth & PostgreSQL (RLS)**:
1. **Rekam Suara** — Rekam ucapan bahasa Indonesia santai langsung dari browser (*"Dapat kiriman 500rb, terus beli ayam geprek 18rb pakai QRIS dan parkir 2rb"*) lalu AI otomatis memecahnya menjadi baris `Pemasukan` dan `Pengeluaran` lengkap dengan sumber dana.
2. **Foto Struk / Bukti Bayar** — Unggah foto struk kertas kasir **atau** screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, m-Banking BCA/Mandiri/BRI) untuk mengekstrak merchant/penerima, tanggal, metode bayar, dan memisahkan biaya admin secara otomatis.
3. **Prompt Cepat** — Ketik catatan bebas dengan slang Rupiah Indonesia tanpa mengisi kolom kategori atau nominal secara manual.

Seluruh transaksi tersimpan secara persisten di tabel `public.transactions` pada **Supabase PostgreSQL**, terisolasi ketat per `user_id` lintas sesi dan perangkat.

---

## ✨ Fitur Utama

- **🔐 Autentikasi Akun & Isolasi Data Cloud (Supabase Auth + RLS):** Halaman **Masuk / Daftar Akun** berbahasa Indonesia, tampilan profil email + tombol **Keluar (Logout)** yang langsung membersihkan state, serta isolasi data ketat per `user_id` di PostgreSQL.
- **🎙️ Voice-to-Transaction (Rekam Suara & Unggah Audio):** Perekaman mikrofon langsung (`MediaRecorder` API) dengan timer & indikator gelombang, mendukung `.webm`, `.wav`, `.mp3`, `.m4a`, `.ogg`, serta ekstraksi gabungan **Pemasukan & Pengeluaran** dalam satu ucapan.
- **🧾 Struk Kertas & Screenshot Bukti Bayar Digital:** Drag-and-drop gambar, akses kamera perangkat, 1-klik **Struk Contoh**, serta pengenalan otomatis merchant/penerima, metode pembayaran (`funding_source`), biaya admin, dan flag **Perlu Cek** untuk bagian buram.
- **⚡ Prompt Cepat & Slang Rupiah Indonesia:** Memahami `rb`, `ribu`, `k`, `seceng`, `goceng`, `ceban`, `noban`, `gocap`, `jt`, serta inferensi sumber dana otomatis (`Tunai`, `QRIS / E-Wallet`, `Transfer Bank`, `Kartu Debit/Kredit`).
- **📅 Ringkasan 7 Hari Terakhir (Arus Kas Mingguan):** Kartu ringkasan 7 hari terakhir pada **Beranda** yang menampilkan **Pemasukan (7 Hari)**, **Pengeluaran (7 Hari)**, **Arus Kas Bersih**, narasi perbandingan mingguan, dan tombol **"Perbarui Ringkasan AI"** (`POST /api/summary/weekly`).
- **💬 "Tanya Spendly" (Chat Analitik Atas Data Sendiri):** Asisten tanya-jawab berbahasa Indonesia di halaman **Analitik & Ringkasan** (`POST /api/chat/analytics`) yang membaca langsung transaksi cloud milik akun aktif dengan 4 chip pertanyaan siap klik.
- **🏷️ Label Sumber Dana & ✏️ Inline Edit Transaksi:** Lencana warna sumber dana pada setiap transaksi, filter **Tipe** & **Sumber Dana**, visualisasi **Distribusi Sumber Dana**, ekspor CSV lengkap (`Tipe` & `Sumber Dana`), serta **Edit Langsung di Baris** pada **Riwayat Transaksi** maupun kartu hasil ekstraksi di **Catat AI** yang langsung tersinkronisasi ke Supabase (menyimpan edit pada item `Perlu Cek` otomatis menaikkan status menjadi `Tinggi`).
- **📊 Arsitektur Multi-Halaman Modern (4 Halaman + Light/Dark Mode):**
  - **Beranda:** 4 KPI Bento Cards (Total Pemasukan, Total Pengeluaran, Saldo / Arus Kas Bersih, Jumlah Transaksi), Ringkasan 7 Hari Terakhir, Grafik Donut Kategori, Insight AI, dan 5 Transaksi Terbaru.
  - **Catat AI:** Workspace multimodal 3 tab dengan **Panel Hasil Ekstraksi Langsung** berfitur Inline Edit.
  - **Riwayat Transaksi:** Pencarian, filter Tipe, Kategori, Sumber Dana, Sumber Input, dan `Perlu Cek`, Inline Edit per baris, Muat Data Contoh, Kosongkan Data (khusus akun aktif), dan Export CSV.
  - **Analitik & Ringkasan:** **Tanya Spendly** AI Chat, Grafik Batang Harian/Kategori, **Distribusi Sumber Dana**, Distribusi Metode Input, Progress Bar Kategori, dan Ringkasan Keuangan AI.

---

## 🛠️ Tech Stack

| Lapisan | Teknologi | Peran dalam Proyek |
| :--- | :--- | :--- |
| **Frontend UI** | React + Vite + Tailwind CSS | Antarmuka multi-halaman responsif dengan layar autentikasi & mode Terang/Gelap |
| **Visualisasi & Ikon** | Recharts + Lucide React | Grafik Donut, Bar Chart harian/kategori, dan ikon fungsional |
| **Autentikasi & Database** | Supabase Auth & PostgreSQL (`@supabase/supabase-js`) | Autentikasi email/password berbasis JWT, persistensi tabel `public.transactions`, dan isolasi Row Level Security (RLS) per akun |
| **AI Engine** | Google Gemini API (`@google/genai` & `google-genai`) | Pemrosesan multimodal audio, struk/bukti bayar, teks, Structured Outputs, Ringkasan Mingguan, & Tanya Spendly |
| **Backend Cloud Run** | Python 3.11 + FastAPI + Uvicorn + Pydantic + Pillow | REST API (`/api/analyze/*`, `/api/summary/weekly`, `/api/chat/analytics`, `/api/health`) & penyajian SPA statis (`dist/`) |
| **Preview Runtime** | Node.js + Express + Multer + TypeScript (`server.ts`) | Server full-stack & proxy API untuk lingkungan pengembangan cepat |
| **Deployment** | Multi-stage Docker + Google Cloud Run | Single-container deployment port `8080` siap produksi |

---

## 📁 Struktur Direktori

```text
.
├── backend/
│   ├── main.py                # FastAPI + google-genai SDK + Pydantic Structured Outputs + SPA server
│   └── requirements.txt       # Dependensi Python (fastapi, uvicorn, google-genai, pydantic, pillow)
├── frontend/
│   ├── public/                # Aset publik termasuk sample-receipt.jpg
│   ├── src/                   # React 18 + Vite + Tailwind CSS + Supabase client (untuk Docker/Cloud Run)
│   └── package.json
├── src/                       # Aplikasi React + TypeScript + Vite (AI Studio live preview)
│   ├── lib/supabaseClient.ts  # Inisialisasi Supabase client (publishable key + RLS)
│   ├── services/              # Gemini API client & Supabase CRUD transactionsService
│   ├── components/            # AuthScreen, SidebarNav, DashboardPage, CapturePage, HistoryPage, AnalyticsPage
│   └── utils/                 # Logika analitik, mapper Supabase, & unit tests
├── server.ts                  # Express + Vite middleware + Gemini proxy endpoints
├── Dockerfile                 # Multi-stage build (Node 20 -> Python 3.11 FastAPI port 8080)
├── .dockerignore              # Mengecualikan node_modules & file sementara dari build context
├── DEPLOY.md                  # Panduan lengkap Bash & PowerShell untuk lokal, Docker, & Cloud Run
├── .env.example               # Template variabel lingkungan (tanpa kunci rahasia)
└── README.md
```

---

## 💻 Instalasi & Menjalankan Secara Lokal

> **Catatan Keamanan:** Simpan `GEMINI_API_KEY` hanya pada variabel lingkungan server atau file `.env` lokal. Gunakan **hanya** `VITE_SUPABASE_PUBLISHABLE_KEY` di sisi client (jangan pernah menaruh `service_role` key di frontend) dan biarkan **Supabase Auth JWT + RLS** menjaga isolasi data per akun. **Jangan pernah melakukan commit file `.env` ke repositori Git.**

### Variabel Lingkungan yang Dibutuhkan

| Variabel | Sisi | Kegunaan |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server (Backend) | Kunci rahasia Google Gemini API untuk ekstraksi multimodal, ringkasan mingguan, dan Tanya Spendly |
| `VITE_SUPABASE_URL` | Client (Frontend) | URL proyek Supabase (tanpa akhiran `/rest/v1/`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client (Frontend) | Publishable key Supabase untuk autentikasi & akses tabel terlindungi RLS |

> **Prasyarat Izin Tabel Supabase:** Pastikan tabel `public.transactions` mengaktifkan RLS per `auth.uid() = user_id` **serta** memberi izin role `authenticated`:
> ```sql
> GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
> ```

### Opsi A — Mode Cloud Run Stack (FastAPI + Vite Frontend)

**Terminal 1 — Backend FastAPI (Port `8000`):**

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

export GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
# Windows PowerShell: $env:GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"

uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```

**Terminal 2 — Frontend Vite (Port `5173`, otomatis proxy `/api` ke `8000`):**

```bash
cd frontend
npm install
# Opsional: set VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di frontend/.env
npm run dev
```

Buka `http://localhost:5173` di browser Anda.

### Opsi B — Mode Full-Stack Node.js / Express (Port `3000`)

```bash
npm install
cp .env.example .env
# Isi GEMINI_API_KEY, VITE_SUPABASE_URL, dan VITE_SUPABASE_PUBLISHABLE_KEY di file .env (jangan commit .env)

npm run dev
```

Buka `http://localhost:3000` di browser Anda. Untuk menjalankan unit test logika transaksi & mapper Supabase:

```bash
npx tsx --test src/utils/expenseLogic.test.ts src/utils/supabaseMapper.test.ts
```

---

## ☁️ Deployment ke Google Cloud Run

Spendly menggunakan multi-stage `Dockerfile` (`node:20-slim` membangun frontend Vite, lalu `python:3.11-slim` menjalankan FastAPI via Uvicorn di port `8080` yang melayani API sekaligus SPA statis).

### Uji Docker Lokal (Port `8080`)

```bash
docker build -t spendly-app .
docker run --rm -p 8080:8080 \
  -e GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA" \
  spendly-app
```

### Deploy Langsung ke Google Cloud Run

Pastikan `gcloud` CLI sudah terautentikasi (`gcloud auth login`) dan project aktif telah dipilih (`gcloud config set project PROJECT_ID_ANDA`):

```bash
gcloud run deploy spendly \
  --source . \
  --region asia-southeast2 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
```

Lihat [`DEPLOY.md`](./DEPLOY.md) untuk perintah versi Windows PowerShell serta rekomendasi Google Secret Manager.

---

## 📄 Lisensi

Proyek ini dirilis di bawah lisensi **MIT License**. Silakan gunakan, modifikasi, dan kembangkan lebih lanjut dengan tetap menyertakan atribusi lisensi.
