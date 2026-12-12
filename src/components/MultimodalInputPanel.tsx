import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Loader2,
  Mic,
  Receipt,
  Send,
  Square,
  Type as TypeIcon,
  Upload,
  X,
} from 'lucide-react';
import type { AnalyzeApiResponse } from '../types';
import {
  analyzeAudioExpense,
  analyzeReceiptExpense,
  analyzeTextExpense,
} from '../services/spendlyApi';
import { formatDuration } from '../utils/expenseLogic';
import { QUICK_PROMPT_EXAMPLES, SAMPLE_RECEIPT_IMAGE_URL } from '../utils/sampleData';

type InputTab = 'audio' | 'receipt' | 'text';

interface MultimodalInputPanelProps {
  onAnalysisSuccess: (result: AnalyzeApiResponse) => void;
}

export function MultimodalInputPanel({ onAnalysisSuccess }: MultimodalInputPanelProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('text');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Tab 1: Audio state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 2: Receipt state
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [receiptNote, setReceiptNote] = useState('');
  const [isDraggingReceipt, setIsDraggingReceipt] = useState(false);
  const [receiptPreviewFailed, setReceiptPreviewFailed] = useState(false);
  const receiptFileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptCameraInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 3: Quick text state
  const [promptText, setPromptText] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      if (receiptPreviewUrl && receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
    };
  }, [audioPreviewUrl, receiptPreviewUrl]);

  function clearFeedback() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function handleSwitchTab(tab: InputTab) {
    setActiveTab(tab);
    clearFeedback();
  }

  // --- Tab 1: Voice Recording & Audio Upload ---
  async function startRecording() {
    clearFeedback();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMessage(
        'Browser Anda tidak mendukung rekaman mikrofon langsung. Gunakan tombol Unggah File Audio di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        const ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : 'webm';
        const recordedFile = new File([blob], `rekaman-spendly.${ext}`, { type: mime });

        if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
        setAudioFile(recordedFile);
        setAudioPreviewUrl(URL.createObjectURL(blob));

        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMessage(
        'Akses mikrofon ditolak atau perangkat tidak tersedia. Izinkan mikrofon atau unggah file audio.'
      );
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  function handleAudioUploadChange(event: ChangeEvent<HTMLInputElement>) {
    clearFeedback();
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Ukuran file audio maksimal 10 MB.');
      return;
    }
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioFile(file);
    setAudioPreviewUrl(URL.createObjectURL(file));
    event.target.value = '';
  }

  function clearSelectedAudio(shouldClearFeedback = true) {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioFile(null);
    setAudioPreviewUrl(null);
    setRecordingSeconds(0);
    if (shouldClearFeedback) clearFeedback();
  }

  async function handleAnalyzeAudio() {
    clearFeedback();
    if (!audioFile) {
      setErrorMessage('Rekam suara atau unggah file audio terlebih dahulu sebelum menganalisis.');
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await analyzeAudioExpense(audioFile, audioFile.name);
      onAnalysisSuccess(result);
      clearSelectedAudio(false);
      setSuccessMessage(
        `Berhasil mengekstrak ${result.transactions.length} transaksi dari rekaman suara.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menganalisis audio. Silakan coba lagi.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  // --- Tab 2: Receipt Upload / Camera / Sample ---
  function selectReceiptFile(file: File) {
    clearFeedback();
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setErrorMessage('Format gambar tidak didukung. Gunakan JPG, JPEG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Ukuran gambar struk maksimal 10 MB.');
      return;
    }
    if (receiptPreviewUrl && receiptPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptFile(file);
    setReceiptPreviewUrl(URL.createObjectURL(file));
    setReceiptPreviewFailed(false);
  }

  function handleReceiptInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) selectReceiptFile(file);
    event.target.value = '';
  }

  function handleReceiptDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingReceipt(false);
    const file = event.dataTransfer.files?.[0];
    if (file) selectReceiptFile(file);
  }

  async function handleLoadSampleReceipt() {
    clearFeedback();
    try {
      const response = await fetch(SAMPLE_RECEIPT_IMAGE_URL);
      if (!response.ok) throw new Error('Gagal memuat gambar struk contoh.');
      const blob = await response.blob();
      const sampleFile = new File([blob], 'struk-kopi-senja.jpg', {
        type: blob.type || 'image/jpeg',
      });
      if (receiptPreviewUrl && receiptPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
      setReceiptFile(sampleFile);
      setReceiptPreviewUrl(SAMPLE_RECEIPT_IMAGE_URL);
      setReceiptPreviewFailed(false);
      setReceiptNote('Struk Kopi & Roti Senja Jakarta');
    } catch {
      setErrorMessage('Tidak dapat memuat gambar struk contoh. Coba unggah foto struk Anda.');
    }
  }

  function clearSelectedReceipt(shouldClearFeedback = true) {
    if (receiptPreviewUrl && receiptPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptFile(null);
    setReceiptPreviewUrl(null);
    setReceiptNote('');
    setReceiptPreviewFailed(false);
    if (shouldClearFeedback) clearFeedback();
  }

  async function handleAnalyzeReceipt(event: FormEvent) {
    event.preventDefault();
    clearFeedback();
    if (!receiptFile) {
      setErrorMessage('Pilih atau ambil foto struk terlebih dahulu sebelum menganalisis.');
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await analyzeReceiptExpense(receiptFile, receiptFile.name, receiptNote);
      onAnalysisSuccess(result);
      clearSelectedReceipt(false);
      setSuccessMessage(
        `Berhasil membaca ${result.transactions.length} item pengeluaran dari foto struk.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal membaca foto struk. Silakan coba lagi.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  // --- Tab 3: Quick Natural Text ---
  async function handleAnalyzeText(event: FormEvent) {
    event.preventDefault();
    clearFeedback();
    const trimmed = promptText.trim();
    if (!trimmed) {
      setErrorMessage(
        'Tulis catatan pengeluaran terlebih dahulu atau klik salah satu contoh cepat di bawah.'
      );
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await analyzeTextExpense(trimmed);
      onAnalysisSuccess(result);
      setSuccessMessage(
        `Berhasil mencatat ${result.transactions.length} transaksi dari catatan singkat.`
      );
      setPromptText('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menganalisis teks. Silakan coba lagi.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <section
      id="catat-cepat"
      aria-labelledby="heading-catat-cepat"
      className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 id="heading-catat-cepat" className="text-base font-semibold text-slate-900">
            Catat Pengeluaran Multimodal
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilih mode tercepat — suara santai, foto struk, atau teks singkat
          </p>
        </div>

        {/* Accessible 3-Tab Segmented Control */}
        <div
          role="tablist"
          aria-label="Mode pencatatan pengeluaran"
          className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            id="tab-audio"
            aria-selected={activeTab === 'audio'}
            aria-controls="panel-audio"
            onClick={() => handleSwitchTab('audio')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 sm:px-3 sm:text-xs ${
              activeTab === 'audio'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Rekam Suara</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-receipt"
            aria-selected={activeTab === 'receipt'}
            aria-controls="panel-receipt"
            onClick={() => handleSwitchTab('receipt')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 sm:px-3 sm:text-xs ${
              activeTab === 'receipt'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Foto Struk</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-text"
            aria-selected={activeTab === 'text'}
            aria-controls="panel-text"
            onClick={() => handleSwitchTab('text')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 sm:px-3 sm:text-xs ${
              activeTab === 'text'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Prompt Cepat</span>
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="mt-5 flex-1">
        {/* TAB 1: VOICE RECORDING */}
        {activeTab === 'audio' && (
          <div
            role="tabpanel"
            id="panel-audio"
            aria-labelledby="tab-audio"
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-7 text-center">
              {/* Waveform bars when recording */}
              <div className="flex h-10 items-center justify-center gap-1.5" aria-hidden="true">
                {[0.4, 0.75, 1, 0.65, 0.9, 0.5, 0.8].map((height, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-transform duration-150 ${
                      isRecording ? 'bg-blue-700 animate-pulse' : 'bg-slate-300'
                    }`}
                    style={{
                      height: `${Math.round(height * 32)}px`,
                      transform: isRecording ? 'scaleY(1)' : 'scaleY(0.45)',
                    }}
                  />
                ))}
              </div>

              <div className="mt-3 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                {formatDuration(recordingSeconds)}
              </div>

              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                {isRecording
                  ? 'Sedang merekam... Sebutkan beberapa pengeluaran sekaligus seperti "ayam geprek 18 ribu, es teh goceng, parkir 2 ribu".'
                  : 'Tekan tombol di bawah untuk merekam pengeluaran harian Anda dengan bahasa Indonesia santai.'}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    disabled={isAnalyzing}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span>Mulai Rekam</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 whitespace-nowrap"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Hentikan Rekaman</span>
                  </button>
                )}

                <input
                  ref={audioInputRef}
                  type="file"
                  accept=".webm,.wav,.mp3,.m4a,.ogg,audio/*"
                  onChange={handleAudioUploadChange}
                  className="sr-only"
                  aria-label="Unggah file audio pengeluaran"
                />
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={isRecording || isAnalyzing}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Unggah Audio</span>
                </button>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-400">
                Mendukung .webm, .wav, .mp3, .m4a (maks. 10 MB)
              </p>
            </div>

            {audioFile && (
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <FileAudio className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {audioFile.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {(audioFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {audioPreviewUrl && (
                    <audio
                      controls
                      src={audioPreviewUrl}
                      className="h-8 max-w-[180px]"
                      aria-label="Pratinjau rekaman audio"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => clearSelectedAudio(true)}
                    aria-label="Hapus audio terpilih"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:text-slate-800"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAnalyzeAudio}
                disabled={isAnalyzing || isRecording || !audioFile}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menganalisis Suara...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Analisis Audio</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: RECEIPT VISION */}
        {activeTab === 'receipt' && (
          <form
            role="tabpanel"
            id="panel-receipt"
            aria-labelledby="tab-receipt"
            onSubmit={handleAnalyzeReceipt}
            className="flex h-full flex-col justify-between gap-4"
          >
            {!receiptPreviewUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingReceipt(true);
                }}
                onDragLeave={() => setIsDraggingReceipt(false)}
                onDrop={handleReceiptDrop}
                className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors ${
                  isDraggingReceipt
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-300 bg-slate-50/70'
                }`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-700 border border-slate-200">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Seret foto struk ke sini atau pilih gambar
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Struk minimarket, restoran, atau nota warung (JPG, PNG, WEBP · maks. 10 MB)
                </p>

                <input
                  ref={receiptFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReceiptInputChange}
                  className="sr-only"
                  aria-label="Pilih file foto struk"
                />
                <input
                  ref={receiptCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleReceiptInputChange}
                  className="sr-only"
                  aria-label="Ambil foto struk menggunakan kamera"
                />

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => receiptFileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pilih Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => receiptCameraInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kamera</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleReceipt}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100/80 whitespace-nowrap"
                  >
                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Coba Struk Contoh</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-start">
                <div className="relative h-52 w-36 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  {!receiptPreviewFailed ? (
                    <img
                      src={receiptPreviewUrl}
                      alt="Pratinjau foto struk belanja"
                      referrerPolicy="no-referrer"
                      onError={() => setReceiptPreviewFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-2 text-center text-[11px] text-slate-500">
                      <Receipt className="mb-1 h-5 w-5 text-slate-400" aria-hidden="true" />
                      <span>Struk siap dianalisis</span>
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {receiptFile?.name ?? 'Struk terpilih'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {receiptFile ? `${(receiptFile.size / 1024).toFixed(1)} KB` : 'Siap diproses'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => clearSelectedReceipt(true)}
                      aria-label="Hapus foto struk terpilih"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:text-slate-900"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="receipt-context-note"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Catatan tambahan (opsional)
                    </label>
                    <input
                      id="receipt-context-note"
                      type="text"
                      value={receiptNote}
                      onChange={(e) => setReceiptNote(e.target.value)}
                      maxLength={300}
                      placeholder="Misal: patungan 2 orang atau bayar pakai QRIS"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <p className="text-xs leading-relaxed text-slate-500">
                    Gemini Vision otomatis membaca daftar item, total Rupiah, dan tanggal struk serta menandai bagian buram sebagai Perlu Cek.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="submit"
                disabled={isAnalyzing || !receiptFile}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Membaca Struk...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Analisis Struk</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: QUICK NATURAL PROMPT */}
        {activeTab === 'text' && (
          <form
            role="tabpanel"
            id="panel-text"
            aria-labelledby="tab-text"
            onSubmit={handleAnalyzeText}
            className="flex h-full flex-col justify-between gap-4"
          >
            <div>
              <label htmlFor="quick-expense-textarea" className="sr-only">
                Catatan pengeluaran harian
              </label>
              <textarea
                id="quick-expense-textarea"
                rows={4}
                value={promptText}
                onChange={(e) => {
                  setPromptText(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                maxLength={2000}
                placeholder='Ketik bebas seperti di chat, misal: "Tadi beli ayam geprek 18rb, es teh goceng, sama parkir 2rb"'
                className="w-full resize-none rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
              />

              <div className="mt-3">
                <p className="text-xs font-medium text-slate-500">Contoh cepat sekali klik:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {QUICK_PROMPT_EXAMPLES.map((example, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPromptText(example);
                        clearFeedback();
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {promptText.length}/2000 karakter
              </span>
              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menganalisis...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Catat dengan AI</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Inline Feedback Alerts */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="input-error-alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Tutup pesan kesalahan"
            className="text-rose-600 hover:text-rose-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          data-testid="input-success-alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <p className="leading-relaxed">{successMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Tutup notifikasi berhasil"
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
