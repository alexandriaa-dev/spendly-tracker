# Panduan Menjalankan & Deploy Spendly ke Google Cloud Run

Panduan ringkas berisi perintah siap pakai untuk menjalankan **Spendly** secara lokal, menguji kontainer Docker di port `8080`, dan melakukan deployment langsung ke **Google Cloud Run**.

---

## 1. Mode Pengembangan Lokal (FastAPI + Vite)

### Bash (macOS / Linux)

```bash
# Terminal 1 — Jalankan Backend FastAPI (port 8000)
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
export GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Jalankan Frontend Vite (port 5173, otomatis proxy /api -> 8000)
cd frontend
npm install
npm run dev
```

### Windows PowerShell

```powershell
# Terminal 1 — Jalankan Backend FastAPI (port 8000)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
$env:GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
uvicorn main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Jalankan Frontend Vite (port 5173, otomatis proxy /api -> 8000)
cd frontend
npm install
npm run dev
```

Buka `http://localhost:5173` di browser Anda.

---

## 2. Build & Uji Docker Lokal (Single Container Port 8080)

### Bash (macOS / Linux)

```bash
docker build -t spendly-app .

docker run --rm -p 8080:8080 \
  -e GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA" \
  spendly-app
```

### Windows PowerShell

```powershell
docker build -t spendly-app .

docker run --rm -p 8080:8080 `
  -e GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA" `
  spendly-app
```

Verifikasi di browser pada `http://localhost:8080` dan cek health endpoint di `http://localhost:8080/api/health`.

---

## 3. Deploy Langsung ke Google Cloud Run (`--source .`)

Pastikan `gcloud` CLI sudah login (`gcloud auth login`) dan project GCP aktif (`gcloud config set project PROJECT_ID_ANDA`).

### Bash (macOS / Linux)

```bash
gcloud run deploy spendly \
  --source . \
  --region asia-southeast2 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
```

### Windows PowerShell

```powershell
gcloud run deploy spendly `
  --source . `
  --region asia-southeast2 `
  --platform managed `
  --allow-unauthenticated `
  --port 8080 `
  --set-env-vars GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
```

> **Catatan Keamanan Produksi:** Untuk produksi jangka panjang, disarankan menyimpan `GEMINI_API_KEY` di Google Secret Manager dan menautkannya dengan flag `--set-secrets GEMINI_API_KEY=spendly-gemini-key:latest`.
