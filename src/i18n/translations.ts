import type {
  ConfidenceLevel,
  FundingSource,
  InputSource,
  Language,
  TransactionCategory,
  TransactionType,
} from '../types';

export const STORAGE_KEY_LANGUAGE = 'spendly_language';

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSavedLanguage(
  storage: StorageLike | null = getDefaultStorage()
): Language | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY_LANGUAGE);
    if (raw === 'id' || raw === 'en') return raw;
  } catch {
    return null;
  }
  return null;
}

export function saveLanguage(
  language: Language,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_LANGUAGE, language);
  } catch {
    // Ignore storage write errors
  }
}

const CATEGORY_EN_MAP: Record<TransactionCategory, string> = {
  'Makanan & Minuman': 'Food & Drinks',
  Transportasi: 'Transportation',
  'Belanja Harian': 'Daily Groceries',
  'Tagihan & Utilitas': 'Bills & Utilities',
  'Hiburan & Gaya Hidup': 'Lifestyle & Leisure',
  'Produktivitas & Lainnya': 'Productivity & Other',
  'Gaji & Freelance': 'Salary & Freelance',
  'Kiriman & Uang Saku': 'Allowance & Transfers',
  'Penjualan & Bisnis': 'Sales & Business',
  Lainnya: 'Other Income',
};

const FUNDING_EN_MAP: Record<FundingSource, string> = {
  Tunai: 'Cash',
  'QRIS / E-Wallet': 'QRIS / E-Wallet',
  'Transfer Bank': 'Bank Transfer',
  'Kartu Debit/Kredit': 'Debit / Credit Card',
};

const TYPE_EN_MAP: Record<TransactionType, string> = {
  Pengeluaran: 'Expense',
  Pemasukan: 'Income',
};

const SOURCE_EN_MAP: Record<InputSource, string> = {
  Suara: 'Voice',
  Struk: 'Receipt',
  Teks: 'Text',
};

const CONFIDENCE_EN_MAP: Record<ConfidenceLevel, string> = {
  Tinggi: 'High',
  Sedang: 'Medium',
  'Perlu Cek': 'Needs Review',
};

export function translateCategory(
  category: TransactionCategory | 'Semua',
  language: Language
): string {
  if (category === 'Semua') return language === 'en' ? 'All Categories' : 'Semua Kategori';
  if (language === 'id') return category;
  return CATEGORY_EN_MAP[category] ?? category;
}

export function translateFundingSource(
  source: FundingSource | 'Semua',
  language: Language
): string {
  if (source === 'Semua') return language === 'en' ? 'All Funding Sources' : 'Semua Sumber Dana';
  if (language === 'id') return source;
  return FUNDING_EN_MAP[source] ?? source;
}

export function translateTransactionType(
  type: TransactionType | 'Semua',
  language: Language
): string {
  if (type === 'Semua') return language === 'en' ? 'All' : 'Semua';
  if (language === 'id') return type;
  return TYPE_EN_MAP[type] ?? type;
}

export function translateInputSource(
  source: InputSource | 'Semua',
  language: Language
): string {
  if (source === 'Semua') return language === 'en' ? 'All' : 'Semua';
  if (language === 'id') return source;
  return SOURCE_EN_MAP[source] ?? source;
}

export function translateConfidence(confidence: ConfidenceLevel, language: Language): string {
  if (language === 'id') return confidence;
  return CONFIDENCE_EN_MAP[confidence] ?? confidence;
}

export interface TranslationDictionary {
  common: {
    all: string;
    save: string;
    saving: string;
    cancel: string;
    close: string;
    edit: string;
    delete: string;
    confirmDeleteShort: string;
    back: string;
    next: string;
    skip: string;
    finish: string;
    reset: string;
    transactionsUnit: string;
    recordsUnit: string;
    needsReview: string;
    review: string;
    looksGood: string;
    today: string;
    noDataYet: string;
    none: string;
    autoHigh: string;
    logout: string;
    loggingOut: string;
    logoutShort: string;
    sessionExpired: string;
    dbLoadError: string;
    dbDeleteError: string;
    dbVerifyError: string;
    dbUpdateError: string;
    dbClearError: string;
    logoutError: string;
    closeDbErrorAria: string;
  };
  loading: {
    bootTitle: string;
    bootSubtitle: string;
    authTitle: string;
    authSubtitle: string;
  };
  languageModal: {
    badge: string;
    title: string;
    subtitle: string;
    idTitle: string;
    idSubtitle: string;
    enTitle: string;
    enSubtitle: string;
    continueBtn: string;
    footerHint: string;
  };
  auth: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    feature1Title: string;
    feature1Desc: string;
    feature2Title: string;
    feature2Desc: string;
    feature3Title: string;
    feature3Desc: string;
    footer: string;
    tabLogin: string;
    tabRegister: string;
    tabListAria: string;
    loginTitle: string;
    registerTitle: string;
    loginSubtitle: string;
    registerSubtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    showPasswordAria: string;
    hidePasswordAria: string;
    submitLogin: string;
    submitRegister: string;
    submittingLogin: string;
    submittingRegister: string;
    invalidEmailError: string;
    shortPasswordError: string;
    passwordMismatchError: string;
    registerCheckEmail: string;
    toggleThemeLightAria: string;
    toggleThemeDarkAria: string;
    changeLanguageLabel: string;
  };
  nav: {
    mainAria: string;
    mobileAria: string;
    collapseSidebar: string;
    expandSidebar: string;
    beranda: string;
    berandaShort: string;
    catat: string;
    catatShort: string;
    riwayat: string;
    riwayatShort: string;
    analitik: string;
    analitikShort: string;
    accountSettings: string;
    openAccountSettingsTitle: string;
    demoAccount: string;
    mobileRecordBtn: string;
    mobileLogoutAria: string;
  };
  dashboard: {
    dailySummaryEyebrow: string;
    subtitle: string;
    ctaRecord: string;
    needsReviewSinglePrefix: string;
    needsReviewSuffix: string;
    inspectNow: string;
    emptyBannerTitle: string;
    emptyBannerDesc: string;
    emptyBannerCta: string;
    weeklyTitle: string;
    weeklyRefreshBtn: string;
    weeklyRefreshing: string;
    weeklyIncome: string;
    weeklyExpense: string;
    weeklyNet: string;
    weeklySurplus: string;
    weeklyDeficit: string;
    weeklyLatestNote: string;
    weeklyCashflowNote: string;
    kpiIncome: string;
    kpiExpense: string;
    kpiNet: string;
    kpiTopCategory: string;
    kpiRecordsOf: string;
    kpiTotalRecords: string;
    kpiPositiveCashflow: string;
    kpiExpenseHigher: string;
    kpiOfTotalExpense: string;
    kpiNoExpenseYet: string;
    chartTitle: string;
    chartSubtitle: string;
    chartDetailLink: string;
    chartEmpty: string;
    chartCenterLabel: string;
    highlightsTitle: string;
    highlightsFavoriteMode: string;
    highlightsTopFunding: string;
    highlightsCta: string;
    recentTitle: string;
    recentSubtitle: string;
    recentSeeAll: string;
    recentEmptyTitle: string;
    recentEmptyDesc: string;
    recentEmptyCta: string;
    weeklyErrorFallback: string;
  };
  capture: {
    eyebrow: string;
    title: string;
    subtitle: string;
    viewAllHistory: string;
    resultsTitle: string;
    resultsEmptySub: string;
    resultsCountSuffix: string;
    emptyTitle: string;
    emptyDesc: string;
    manageInHistory: string;
    itemRequiredError: string;
    amountPositiveError: string;
    dateInvalidError: string;
    saveRowError: string;
    panelTitle: string;
    panelSubtitle: string;
    tabAudio: string;
    tabReceipt: string;
    tabText: string;
    audioIntro: string;
    audioStop: string;
    audioRecord: string;
    audioUpload: string;
    audioRecordingStatus: string;
    audioFileReady: string;
    audioRemoveAria: string;
    audioAnalyzeBtn: string;
    audioAnalyzing: string;
    audioBrowserUnsupported: string;
    audioMicDenied: string;
    audioMicNotFound: string;
    audioMicFailed: string;
    audioEmptyBlob: string;
    audioRecordFail: string;
    audioTooLarge: string;
    audioFormatUnsupported: string;
    audioSuccessPrefix: string;
    audioSuccessSuffix: string;
    audioNoTx: string;
    receiptIntro: string;
    receiptDropTitle: string;
    receiptDropSub: string;
    receiptTakePhoto: string;
    receiptPickFile: string;
    receiptTooLarge: string;
    receiptInvalidType: string;
    receiptCompressing: string;
    receiptPreviewFailed: string;
    receiptChangeBtn: string;
    receiptNoteLabel: string;
    receiptNotePlaceholder: string;
    receiptAnalyzeBtn: string;
    receiptAnalyzing: string;
    receiptSuccessPrefix: string;
    receiptSuccessSuffix: string;
    receiptNoTx: string;
    textLabel: string;
    textPlaceholder: string;
    textExamplesTitle: string;
    textCharUnit: string;
    textSubmitBtn: string;
    textSubmitting: string;
    textEmptyError: string;
    textSuccessPrefix: string;
    textSuccessSuffix: string;
    textNoTx: string;
    quickPromptExamples: readonly string[];
  };
  history: {
    eyebrow: string;
    title: string;
    subtitle: string;
    exportCsv: string;
    clearData: string;
    recordNew: string;
    searchLabel: string;
    searchPlaceholder: string;
    filterCategoryAria: string;
    filterFundingAria: string;
    filterTypeAria: string;
    filterSourceAria: string;
    expenseGroup: string;
    incomeGroup: string;
    showingPrefix: string;
    showingOf: string;
    filteredIn: string;
    filteredOut: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyCta: string;
    noMatchTitle: string;
    noMatchDesc: string;
    resetFilterBtn: string;
    colDate: string;
    colTransaction: string;
    colCategory: string;
    colFunding: string;
    colInput: string;
    colStatus: string;
    colAmount: string;
    colActions: string;
    editDateAria: string;
    editItemAria: string;
    editCategoryAria: string;
    editFundingAria: string;
    editAmountAria: string;
    editTxTitle: string;
    inspectTxTitle: string;
    verifyTxTitle: string;
    deleteTxTitle: string;
    clearModalTitle: string;
    clearModalDescPrefix: string;
    clearModalDescSuffix: string;
    clearModalConfirm: string;
    clearModalClearing: string;
    editModalVerifyTitle: string;
    editModalEditTitle: string;
    editModalMetaPrefix: string;
    editModalMetaStatus: string;
    editModalNotePrefix: string;
    editModalNeedsReviewFallback: string;
    editModalTypeLabel: string;
    editModalItemLabel: string;
    editModalItemPlaceholder: string;
    editModalAmountLabel: string;
    editModalDateLabel: string;
    editModalCategoryLabel: string;
    editModalFundingLabel: string;
    editModalNotesLabel: string;
    editModalNotesPlaceholder: string;
    editModalVerifyCheckbox: string;
    editModalSaveBtn: string;
    editModalDeleteBtn: string;
    editModalDeleting: string;
  };
  analytics: {
    eyebrow: string;
    title: string;
    subtitle: string;
    askTitle: string;
    askSubtitle: string;
    clearChat: string;
    quickQuestionsLabel: string;
    quickQuestions: readonly string[];
    askPlaceholder: string;
    askSend: string;
    askLoading: string;
    askSessionNote: string;
    askEmptyError: string;
    askFallbackError: string;
    emptyBannerTitle: string;
    emptyBannerDesc: string;
    emptyBannerCta: string;
    trendTitle: string;
    trendSubtitle: string;
    trendTooltipIncome: string;
    trendTooltipExpense: string;
    fundingTitle: string;
    fundingSubtitle: string;
    fundingExpenseShare: string;
    fundingIncomePrefix: string;
    categoryTitle: string;
    categorySubtitle: string;
    categoryEmpty: string;
    methodsTitle: string;
    methodsSubtitle: string;
    methodVoiceDesc: string;
    methodReceiptDesc: string;
    methodTextDesc: string;
    summaryCardTitle: string;
    observationsLabel: string;
    avgExpensePrefix: string;
    avgExpenseSuffix: string;
  };
  account: {
    eyebrow: string;
    title: string;
    subtitle: string;
    sectionAccount: string;
    sectionAccountSub: string;
    activeSessionBadge: string;
    memberSincePrefix: string;
    rlsProtected: string;
    usernameTitle: string;
    usernameDesc: string;
    registeredEmailLabel: string;
    usernameFieldLabel: string;
    usernamePlaceholder: string;
    usernameHintPrefix: string;
    usernameSaveBtn: string;
    usernameSaving: string;
    usernameTooShort: string;
    usernameTooLong: string;
    usernameUnchanged: string;
    usernameSuccess: string;
    usernameFail: string;
    passwordTitle: string;
    passwordDesc: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    passwordSaveBtn: string;
    passwordSaving: string;
    passwordTooShort: string;
    passwordMismatch: string;
    passwordDemoBlocked: string;
    passwordSuccess: string;
    passwordFail: string;
    sectionSettings: string;
    sectionSettingsSub: string;
    prefsSavedNotice: string;
    themeTitle: string;
    themeDesc: string;
    themeLightTitle: string;
    themeLightDesc: string;
    themeDarkTitle: string;
    themeDarkDesc: string;
    languageTitle: string;
    languageDesc: string;
    languageIdDesc: string;
    languageEnDesc: string;
    fundingTitle: string;
    fundingDesc: string;
    fundingActivePrefix: string;
    prefsExtraTitle: string;
    prefsExtraDesc: string;
    confirmDeleteTitle: string;
    confirmDeleteDesc: string;
    showWeeklyTitle: string;
    showWeeklyDesc: string;
    guideTitle: string;
    guideDesc: string;
    guideReplayBtn: string;
  };
  tour: {
    bannerText: string;
    bannerExit: string;
    stepOf: string;
    steps: {
      dashboardSummary: { title: string; description: string };
      navRecord: { title: string; description: string };
      recordTabs: { title: string; description: string };
      historyEdit: { title: string; description: string };
      askSpendly: { title: string; description: string };
      navProfile: { title: string; description: string };
    };
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  id: {
    common: {
      all: 'Semua',
      save: 'Simpan',
      saving: 'Menyimpan...',
      cancel: 'Batal',
      close: 'Tutup',
      edit: 'Edit',
      delete: 'Hapus',
      confirmDeleteShort: 'Hapus?',
      back: 'Kembali',
      next: 'Lanjut',
      skip: 'Lewati',
      finish: 'Selesai',
      reset: 'Reset',
      transactionsUnit: 'transaksi',
      recordsUnit: 'catatan',
      needsReview: 'Perlu Cek',
      review: 'Periksa',
      looksGood: 'Sesuai',
      today: 'Hari ini',
      noDataYet: 'Belum ada data',
      none: 'Belum ada',
      autoHigh: 'Otomatis Tinggi',
      logout: 'Keluar (Logout)',
      loggingOut: 'Keluar...',
      logoutShort: 'Keluar',
      sessionExpired: 'Sesi akun tidak ditemukan. Silakan masuk kembali.',
      dbLoadError: 'Gagal memuat transaksi dari database. Silakan muat ulang halaman.',
      dbDeleteError: 'Gagal menghapus transaksi dari database.',
      dbVerifyError: 'Gagal memverifikasi transaksi di database.',
      dbUpdateError: 'Gagal memperbarui transaksi di database.',
      dbClearError: 'Gagal mengosongkan transaksi dari database.',
      logoutError: 'Gagal keluar dari akun. Silakan coba lagi.',
      closeDbErrorAria: 'Tutup pesan kesalahan database',
    },
    loading: {
      bootTitle: 'Menyiapkan Spendly...',
      bootSubtitle: 'Memeriksa sesi, tema, dan preferensi bahasa Anda',
      authTitle: 'Masuk ke akun & menyinkronkan catatanmu...',
      authSubtitle: 'Menyiapkan profil dan memuat catatan transaksi dengan aman',
    },
    languageModal: {
      badge: 'Preferensi Bahasa · Language Preference',
      title: 'Pilih Bahasa Anda / Choose Your Language',
      subtitle:
        'Pilih bahasa utama untuk seluruh tampilan, panduan interaktif, dan Tanya Spendly. Anda dapat mengubahnya kapan saja di Pengaturan & Akun.',
      idTitle: 'Bahasa Indonesia',
      idSubtitle: 'Antarmuka, panduan, dan Tanya Spendly dalam bahasa Indonesia alami.',
      enTitle: 'English',
      enSubtitle: 'Full English interface, interactive guide, and Ask Spendly responses.',
      continueBtn: 'Lanjutkan · Continue',
      footerHint: 'Tersimpan otomatis di perangkat ini',
    },
    auth: {
      eyebrow: 'Pencatat Keuangan Harian',
      headline: 'Catat pemasukan & pengeluaran dalam hitungan detik, tersimpan aman per akun.',
      subheadline:
        'Cukup rekam suara santai, unggah foto struk kertas atau screenshot QRIS/m-banking, atau ketik catatan bebas. Seluruh riwayat Anda tersinkronisasi otomatis ke cloud.',
      feature1Title: 'Input Suara, Struk, QRIS & Catatan Cepat',
      feature1Desc:
        'Otomatis memisahkan item pemasukan, pengeluaran, kategori, serta sumber dana dalam satu kali kirim.',
      feature2Title: 'Ringkasan 7 Hari & Tanya Spendly',
      feature2Desc:
        'Pantau arus kas bersih mingguan dan ajukan pertanyaan langsung atas riwayat transaksi maupun cara pakai aplikasi.',
      feature3Title: 'Isolasi Data Ketat dengan Supabase PostgreSQL',
      feature3Desc:
        'Setiap akun dilindungi autentikasi dan Row Level Security sehingga catatan Anda hanya bisa diakses oleh Anda.',
      footer: 'Spendly · Pencatat Keuangan Harian & Sinkronisasi Cloud',
      tabLogin: 'Masuk',
      tabRegister: 'Daftar Akun',
      tabListAria: 'Pilih masuk atau daftar akun',
      loginTitle: 'Masuk ke Spendly',
      registerTitle: 'Buat Akun Spendly Baru',
      loginSubtitle: 'Akses riwayat transaksi dan ringkasan keuangan Anda dari perangkat mana saja.',
      registerSubtitle: 'Mulai dengan catatan bersih khusus milik Anda, terpisah dari akun lain.',
      emailLabel: 'Alamat Email',
      emailPlaceholder: 'nama@email.com',
      passwordLabel: 'Kata Sandi',
      passwordPlaceholder: 'Minimal 6 karakter',
      confirmPasswordLabel: 'Konfirmasi Kata Sandi',
      confirmPasswordPlaceholder: 'Ulangi kata sandi Anda',
      showPasswordAria: 'Tampilkan kata sandi',
      hidePasswordAria: 'Sembunyikan kata sandi',
      submitLogin: 'Masuk ke Akun',
      submitRegister: 'Daftar & Mulai Catat',
      submittingLogin: 'Memverifikasi...',
      submittingRegister: 'Mendaftarkan...',
      invalidEmailError: 'Masukkan alamat email yang valid terlebih dahulu.',
      shortPasswordError: 'Kata sandi minimal harus terdiri dari 6 karakter.',
      passwordMismatchError: 'Konfirmasi kata sandi tidak cocok. Periksa kembali.',
      registerCheckEmail:
        'Akun berhasil dibuat! Silakan cek kotak masuk email Anda untuk konfirmasi, atau langsung masuk pada tab Masuk.',
      toggleThemeLightAria: 'Aktifkan mode terang',
      toggleThemeDarkAria: 'Aktifkan mode gelap',
      changeLanguageLabel: 'ID / EN',
    },
    nav: {
      mainAria: 'Navigasi utama',
      mobileAria: 'Navigasi seluler',
      collapseSidebar: 'Ciutkan bilah samping',
      expandSidebar: 'Perluas bilah samping',
      beranda: 'Beranda',
      berandaShort: 'Beranda',
      catat: 'Catat Transaksi',
      catatShort: 'Catat',
      riwayat: 'Riwayat Transaksi',
      riwayatShort: 'Riwayat',
      analitik: 'Analitik & Ringkasan',
      analitikShort: 'Analitik',
      accountSettings: 'Pengaturan & Akun',
      openAccountSettingsTitle: 'Buka Pengaturan & Akun',
      demoAccount: 'Akun Demo',
      mobileRecordBtn: 'Catat',
      mobileLogoutAria: 'Keluar dari akun',
    },
    dashboard: {
      dailySummaryEyebrow: 'Ringkasan Harian',
      subtitle: 'Catat pemasukan dan pengeluaran dari suara, struk kertas, maupun bukti bayar digital.',
      ctaRecord: 'Catat Transaksi',
      needsReviewSinglePrefix: 'Ada',
      needsReviewSuffix:
        'transaksi berstatus Perlu Cek (misal angka struk kurang jelas atau nominal perlu dipastikan).',
      inspectNow: 'Periksa Sekarang',
      emptyBannerTitle: 'Akun Anda masih kosong — siap mencatat transaksi pertama!',
      emptyBannerDesc:
        'Seluruh catatan Anda disimpan privat di database cloud khusus akun ini. Mulai catat lewat suara, foto struk/QRIS, atau ketikan singkat.',
      emptyBannerCta: 'Catat Transaksi Pertama',
      weeklyTitle: 'Ringkasan 7 Hari Terakhir',
      weeklyRefreshBtn: 'Perbarui Ringkasan',
      weeklyRefreshing: 'Menyusun...',
      weeklyIncome: 'Pemasukan (7 Hari)',
      weeklyExpense: 'Pengeluaran (7 Hari)',
      weeklyNet: 'Arus Kas Bersih',
      weeklySurplus: 'Surplus',
      weeklyDeficit: 'Defisit',
      weeklyLatestNote: 'Ringkasan Mingguan Terbaru',
      weeklyCashflowNote: 'Ringkasan Arus Kas Mingguan',
      kpiIncome: 'Total Pemasukan',
      kpiExpense: 'Total Pengeluaran',
      kpiNet: 'Arus Kas Bersih',
      kpiTopCategory: 'Kategori Belanja Terbesar',
      kpiRecordsOf: 'catatan pemasukan',
      kpiTotalRecords: 'total transaksi tercatat',
      kpiPositiveCashflow: 'Saldo arus kas positif',
      kpiExpenseHigher: 'Pengeluaran melebihi pemasukan',
      kpiOfTotalExpense: 'dari total pengeluaran',
      kpiNoExpenseYet: 'Belum ada pengeluaran',
      chartTitle: 'Distribusi Pengeluaran per Kategori',
      chartSubtitle: 'Proporsi belanja otomatis berdasarkan kategori pengeluaran',
      chartDetailLink: 'Detail',
      chartEmpty: 'Catat pengeluaran pertama Anda untuk melihat distribusi kategori.',
      chartCenterLabel: 'Pengeluaran',
      highlightsTitle: 'Sorotan Keuangan',
      highlightsFavoriteMode: 'Mode Terfavorit',
      highlightsTopFunding: 'Sumber Dana Utama',
      highlightsCta: 'Tanya Spendly & Analitik',
      recentTitle: 'Transaksi Terbaru',
      recentSubtitle: '5 pencatatan terakhir lengkap dengan label sumber dana dan tipe transaksi',
      recentSeeAll: 'Lihat Semua',
      recentEmptyTitle: 'Belum ada transaksi tersimpan',
      recentEmptyDesc:
        'Catat transaksi pertama Anda lewat suara, foto struk/QRIS, atau ketikan singkat.',
      recentEmptyCta: 'Catat Transaksi Pertama',
      weeklyErrorFallback: 'Gagal memperbarui ringkasan mingguan. Silakan coba lagi.',
    },
    capture: {
      eyebrow: 'Pencatatan Cepat',
      title: 'Catat Transaksi',
      subtitle:
        'Rekam suara santai, unggah foto struk atau screenshot QRIS/e-wallet/m-banking, atau ketik catatan singkat untuk pemasukan dan pengeluaran sekaligus.',
      viewAllHistory: 'Lihat Semua Riwayat',
      resultsTitle: 'Transaksi Tercatat',
      resultsEmptySub: 'Daftar pemasukan & pengeluaran yang baru Anda catat akan muncul di sini',
      resultsCountSuffix: 'item tercatat & tersimpan — bisa diedit langsung',
      emptyTitle: 'Belum ada transaksi baru pada sesi ini',
      emptyDesc:
        'Kirim rekaman suara, foto struk kertas / screenshot QRIS, atau catatan singkat di panel kiri. Setiap item yang tersimpan bisa langsung diedit di sini.',
      manageInHistory: 'Kelola di Riwayat Transaksi',
      itemRequiredError: 'Nama item tidak boleh kosong.',
      amountPositiveError: 'Nominal harus lebih besar dari Rp 0.',
      dateInvalidError: 'Format tanggal tidak valid.',
      saveRowError: 'Gagal menyimpan perubahan transaksi.',
      panelTitle: 'Pilih Mode Pencatatan',
      panelSubtitle: 'Catat pengeluaran & pemasukan via suara, struk/bukti bayar, atau teks',
      tabAudio: 'Rekam Suara',
      tabReceipt: 'Foto Struk / Bukti Bayar',
      tabText: 'Catatan Cepat',
      audioIntro:
        'Sebutkan pemasukan dan pengeluaran sekaligus beserta metode bayarnya (misal: "Dapat transfer kiriman 500rb BCA, terus beli ayam geprek 18rb pakai QRIS dan parkir 2rb tunai").',
      audioStop: 'Hentikan Rekaman',
      audioRecord: 'Mulai Rekam Suara',
      audioUpload: 'Unggah File Audio',
      audioRecordingStatus: 'Merekam suara... bicaralah dengan santai seperti biasa.',
      audioFileReady: 'Audio siap diproses',
      audioRemoveAria: 'Hapus rekaman audio',
      audioAnalyzeBtn: 'Catat dari Audio',
      audioAnalyzing: 'Memproses rekaman suara...',
      audioBrowserUnsupported:
        'Browser ini belum mendukung rekaman mikrofon langsung. Silakan unggah file audio (.mp3, .wav, .m4a, .webm).',
      audioMicDenied:
        'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser Anda atau unggah file audio.',
      audioMicNotFound: 'Mikrofon tidak ditemukan pada perangkat ini. Silakan unggah file audio.',
      audioMicFailed: 'Gagal mengakses mikrofon. Coba ulangi atau unggah file audio.',
      audioEmptyBlob: 'Rekaman audio kosong. Coba rekam lagi minimal 1-2 detik.',
      audioRecordFail: 'Terjadi kendala saat merekam suara. Coba ulangi.',
      audioTooLarge: 'Ukuran file audio melebihi batas 10 MB.',
      audioFormatUnsupported:
        'Format file tidak didukung. Gunakan file audio .webm, .wav, .mp3, .m4a, atau .ogg.',
      audioSuccessPrefix: 'Berhasil mencatat dan menyimpan',
      audioSuccessSuffix: 'transaksi dari rekaman suara.',
      audioNoTx:
        'Tidak ada transaksi yang terdeteksi dari rekaman suara. Coba sebutkan item dan nominal lebih jelas.',
      receiptIntro:
        'Mendukung foto struk kertas (termasuk yang agak pudar atau kusut) maupun screenshot bukti bayar digital (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking).',
      receiptDropTitle: 'Tarik & lepas foto struk atau screenshot QRIS/e-wallet di sini',
      receiptDropSub: 'JPG, PNG, atau WEBP (maks. 10 MB · gambar besar dioptimalkan otomatis)',
      receiptTakePhoto: 'Ambil Foto',
      receiptPickFile: 'Pilih Gambar / Screenshot',
      receiptTooLarge: 'Ukuran gambar melebihi batas 10 MB.',
      receiptInvalidType: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.',
      receiptCompressing: 'Mengoptimalkan ukuran gambar agar cepat dibaca...',
      receiptPreviewFailed: 'Pratinjau tidak dapat ditampilkan, tetapi file tetap siap diproses.',
      receiptChangeBtn: 'Ganti Gambar',
      receiptNoteLabel: 'Catatan tambahan (opsional)',
      receiptNotePlaceholder: 'Misal: Bayar pakai QRIS GoPay, atau ini transfer masuk dari klien',
      receiptAnalyzeBtn: 'Baca Struk / Bukti',
      receiptAnalyzing: 'Membaca struk / bukti bayar...',
      receiptSuccessPrefix: 'Berhasil mencatat dan menyimpan',
      receiptSuccessSuffix: 'transaksi dari struk / bukti bayar.',
      receiptNoTx:
        'Tidak ditemukan item transaksi pada gambar tersebut. Coba unggah foto yang lebih terang dan jelas.',
      textLabel: 'Tulis pemasukan atau pengeluaran harian Anda',
      textPlaceholder:
        'Ketik bebas seperti di chat, misal: "Dapat kiriman 500rb transfer BCA, terus beli ayam geprek 18rb pakai QRIS dan parkir 2rb"',
      textExamplesTitle: 'Contoh cepat sekali klik (termasuk pemasukan & sumber dana):',
      textCharUnit: 'karakter',
      textSubmitBtn: 'Simpan Transaksi',
      textSubmitting: 'Memproses transaksi...',
      textEmptyError: 'Tuliskan pemasukan atau pengeluaran Anda terlebih dahulu.',
      textSuccessPrefix: 'Berhasil mencatat dan menyimpan',
      textSuccessSuffix: 'transaksi dari catatan singkat.',
      textNoTx:
        'Belum ada transaksi yang terdeteksi. Coba sertakan nama item dan nominal Rupiah-nya.',
      quickPromptExamples: [
        'Dapat kiriman 500rb via transfer bank, terus beli ayam geprek 18rb pakai QRIS dan parkir 2rb tunai',
        'Ngopi susu gula aren 28k pakai GoPay, isi pertalite 35 ribu tunai, dan beli galon 21rb',
        'Bayar token listrik 100rb via m-banking BCA, belanja Indomaret 47.500 debit, sama ojek online ceban',
      ],
    },
    history: {
      eyebrow: 'Buku Catatan Arus Kas',
      title: 'Riwayat Transaksi',
      subtitle:
        'Cari, filter berdasarkan tipe, kategori, atau sumber dana, edit langsung di baris, dan ekspor CSV.',
      exportCsv: 'Export CSV',
      clearData: 'Kosongkan Data',
      recordNew: 'Catat Baru',
      searchLabel: 'Cari transaksi',
      searchPlaceholder: 'Cari item, kategori, sumber dana, atau catatan...',
      filterCategoryAria: 'Filter berdasarkan kategori',
      filterFundingAria: 'Filter berdasarkan sumber dana',
      filterTypeAria: 'Filter tipe transaksi',
      filterSourceAria: 'Filter sumber input',
      expenseGroup: 'Pengeluaran',
      incomeGroup: 'Pemasukan',
      showingPrefix: 'Menampilkan',
      showingOf: 'dari',
      filteredIn: 'Masuk:',
      filteredOut: 'Keluar:',
      emptyTitle: 'Belum ada catatan transaksi',
      emptyDesc:
        'Catat pemasukan atau pengeluaran lewat rekaman suara, foto struk / bukti bayar, atau teks singkat di halaman Catat Transaksi.',
      emptyCta: 'Catat Transaksi Pertama',
      noMatchTitle: 'Tidak ada transaksi yang cocok dengan filter',
      noMatchDesc:
        'Coba ubah kata kunci pencarian atau reset filter kategori, tipe, dan sumber dana.',
      resetFilterBtn: 'Reset Filter',
      colDate: 'Tanggal',
      colTransaction: 'Transaksi',
      colCategory: 'Kategori',
      colFunding: 'Sumber Dana',
      colInput: 'Input',
      colStatus: 'Status',
      colAmount: 'Nominal (Rp)',
      colActions: 'Aksi',
      editDateAria: 'Edit tanggal',
      editItemAria: 'Edit nama transaksi',
      editCategoryAria: 'Edit kategori',
      editFundingAria: 'Edit sumber dana',
      editAmountAria: 'Edit nominal Rupiah',
      editTxTitle: 'Edit langsung di baris ini',
      inspectTxTitle: 'Edit & verifikasi langsung di baris ini',
      verifyTxTitle: 'Tandai sudah dicek',
      deleteTxTitle: 'Hapus transaksi',
      clearModalTitle: 'Kosongkan Semua Transaksi?',
      clearModalDescPrefix: 'Tindakan ini akan menghapus',
      clearModalDescSuffix:
        'transaksi yang tersimpan di akun Anda. Pastikan Anda sudah mengekspor CSV bila data masih dibutuhkan.',
      clearModalConfirm: 'Ya, Kosongkan Semua',
      clearModalClearing: 'Menghapus...',
      editModalVerifyTitle: 'Periksa & Verifikasi Transaksi',
      editModalEditTitle: 'Edit Detail Transaksi',
      editModalMetaPrefix: 'Sumber:',
      editModalMetaStatus: 'Status saat ini:',
      editModalNotePrefix: 'Catatan:',
      editModalNeedsReviewFallback:
        'Item ini ditandai Perlu Cek. Pastikan tipe, nama item, sumber dana, kategori, dan nominal Rupiah sudah benar.',
      editModalTypeLabel: 'Tipe Transaksi',
      editModalItemLabel: 'Nama Item / Deskripsi',
      editModalItemPlaceholder: 'Misal: Ayam Geprek Sambal Matah',
      editModalAmountLabel: 'Nominal (Rp)',
      editModalDateLabel: 'Tanggal',
      editModalCategoryLabel: 'Kategori',
      editModalFundingLabel: 'Sumber Dana',
      editModalNotesLabel: 'Catatan (opsional)',
      editModalNotesPlaceholder: 'Tambahkan catatan singkat jika perlu',
      editModalVerifyCheckbox: 'Tandai transaksi ini sudah diverifikasi (Status: Tinggi)',
      editModalSaveBtn: 'Simpan Perubahan',
      editModalDeleteBtn: 'Hapus Transaksi',
      editModalDeleting: 'Menghapus...',
    },
    analytics: {
      eyebrow: 'Laporan & Analitik',
      title: 'Analitik & Ringkasan',
      subtitle:
        'Tanya langsung soal keuangan maupun cara pakai Spendly, pantau tren harian, dan lihat distribusi sumber dana.',
      askTitle: 'Tanya Spendly',
      askSubtitle:
        'Ajukan pertanyaan tentang pengeluaran, pemasukan, sumber dana, atau cara menggunakan fitur Spendly.',
      clearChat: 'Bersihkan Chat',
      quickQuestionsLabel: 'Pertanyaan populer sekali klik:',
      quickQuestions: [
        'Minggu ini paling boros di mana?',
        'Berapa total pengeluaran lewat QRIS / E-Wallet?',
        'Bandingkan pemasukan dan pengeluaranku 7 hari terakhir',
        'Bagaimana cara mencatat pakai foto struk atau QRIS?',
      ],
      askPlaceholder:
        'Tanya tentang keuanganmu atau cara pakai Spendly, misal: "Bagaimana cara edit transaksi?"',
      askSend: 'Kirim',
      askLoading: 'Menyusun jawaban...',
      askSessionNote:
        'Percakapan disimpan sementara selama kamu di halaman ini dan otomatis dibersihkan saat berpindah menu.',
      askEmptyError: 'Tuliskan pertanyaan kamu terlebih dahulu.',
      askFallbackError: 'Gagal menghubungi Tanya Spendly. Silakan coba lagi.',
      emptyBannerTitle: 'Grafik keuangan akan muncul setelah transaksi pertama dicatat',
      emptyBannerDesc:
        'Kamu tetap bisa menanyakan cara penggunaan fitur Spendly lewat Tanya Spendly di atas, atau langsung catat transaksi pertamamu.',
      emptyBannerCta: 'Catat Transaksi Pertama',
      trendTitle: 'Tren Arus Kas Harian',
      trendSubtitle: 'Perbandingan pemasukan dan pengeluaran per tanggal (Rupiah)',
      trendTooltipIncome: 'Pemasukan',
      trendTooltipExpense: 'Pengeluaran',
      fundingTitle: 'Penggunaan Sumber Dana',
      fundingSubtitle: 'Distribusi pengeluaran & aktivitas berdasarkan metode bayar',
      fundingExpenseShare: 'belanja',
      fundingIncomePrefix: 'Masuk:',
      categoryTitle: 'Rincian Pengeluaran per Kategori',
      categorySubtitle: 'Diurutkan dari total pengeluaran tertinggi',
      categoryEmpty: 'Belum ada transaksi pengeluaran untuk dianalisis.',
      methodsTitle: 'Penggunaan Metode Pencatatan',
      methodsSubtitle: 'Perbandingan kebiasaan mencatat via Suara, Struk/QRIS, dan Teks',
      methodVoiceDesc: 'Rekaman suara langsung atau unggahan audio',
      methodReceiptDesc: 'Foto struk kertas & screenshot QRIS/e-wallet',
      methodTextDesc: 'Catatan teks singkat dalam bahasa sehari-hari',
      summaryCardTitle: 'Ringkasan Keuangan',
      observationsLabel: 'Catatan Utama',
      avgExpensePrefix: 'Rata-rata pengeluaran:',
      avgExpenseSuffix: '/ transaksi',
    },
    account: {
      eyebrow: 'Akun & Preferensi Aplikasi',
      title: 'Pengaturan & Akun',
      subtitle:
        'Kelola profil, kata sandi, tampilan tema, bahasa, sumber dana default, serta preferensi pencatatan Spendly.',
      sectionAccount: 'Akun',
      sectionAccountSub: 'Profil & Keamanan',
      activeSessionBadge: 'Sesi Aktif',
      memberSincePrefix: 'Bergabung',
      rlsProtected: 'Data Terisolasi (RLS)',
      usernameTitle: 'Ubah Username',
      usernameDesc: 'Nama panggilan yang ditampilkan di profil bilah samping dan sapaan harian Beranda.',
      registeredEmailLabel: 'Email Terdaftar',
      usernameFieldLabel: 'Username / Nama Tampilan',
      usernamePlaceholder: 'Misal: Diva Pratama',
      usernameHintPrefix: '2–40 karakter. Akan digunakan untuk sapaan personal seperti',
      usernameSaveBtn: 'Simpan Username',
      usernameSaving: 'Menyimpan...',
      usernameTooShort: 'Username minimal harus terdiri dari 2 karakter.',
      usernameTooLong: 'Username maksimal terdiri dari 40 karakter.',
      usernameUnchanged: 'Username masih sama seperti saat ini.',
      usernameSuccess: 'Username berhasil diperbarui. Sapaan dan profil Anda langsung disesuaikan.',
      usernameFail: 'Gagal memperbarui username. Silakan coba kembali.',
      passwordTitle: 'Ubah Kata Sandi',
      passwordDesc: 'Gunakan kombinasi minimal 6 karakter agar keamanan akun Anda tetap terjaga.',
      newPasswordLabel: 'Kata Sandi Baru',
      newPasswordPlaceholder: 'Minimal 6 karakter',
      confirmPasswordLabel: 'Konfirmasi Kata Sandi Baru',
      confirmPasswordPlaceholder: 'Ulangi kata sandi baru',
      passwordSaveBtn: 'Perbarui Kata Sandi',
      passwordSaving: 'Memperbarui...',
      passwordTooShort: 'Kata sandi baru minimal harus terdiri dari 6 karakter.',
      passwordMismatch: 'Konfirmasi kata sandi baru tidak cocok. Periksa kembali.',
      passwordDemoBlocked:
        'Kata sandi akun demo tidak dapat diubah agar tetap dapat digunakan bersama.',
      passwordSuccess: 'Kata sandi akun berhasil diperbarui.',
      passwordFail: 'Gagal memperbarui kata sandi. Silakan coba kembali.',
      sectionSettings: 'Pengaturan Aplikasi',
      sectionSettingsSub: 'Tampilan, Bahasa, Pencatatan & Panduan',
      prefsSavedNotice: 'Pengaturan tersimpan otomatis',
      themeTitle: 'Tampilan / Tema',
      themeDesc: 'Pilih tema antarmuka yang paling nyaman untuk penggunaan harian Anda.',
      themeLightTitle: 'Terang',
      themeLightDesc: 'Bersih & cerah untuk siang hari',
      themeDarkTitle: 'Gelap',
      themeDarkDesc: 'Nyaman di mata saat malam hari',
      languageTitle: 'Bahasa / Language',
      languageDesc:
        'Ubah bahasa seluruh antarmuka, panduan interaktif, dan jawaban Tanya Spendly secara langsung.',
      languageIdDesc: 'Antarmuka & balasan dalam bahasa Indonesia',
      languageEnDesc: 'Full English UI & Ask Spendly responses',
      fundingTitle: 'Sumber Dana Default',
      fundingDesc:
        'Digunakan otomatis ketika catatan, suara, atau struk tidak menyebutkan metode pembayaran.',
      fundingActivePrefix: 'Sumber dana default aktif:',
      prefsExtraTitle: 'Preferensi Tambahan',
      prefsExtraDesc: 'Sesuaikan perilaku tampilan Beranda dan perlindungan saat menghapus data.',
      confirmDeleteTitle: 'Konfirmasi sebelum menghapus transaksi',
      confirmDeleteDesc:
        'Tampilkan konfirmasi singkat di baris tabel sebelum menghapus catatan agar tidak terhapus tidak sengaja.',
      showWeeklyTitle: 'Tampilkan ringkasan 7 hari di Beranda',
      showWeeklyDesc:
        'Menampilkan kartu perbandingan pemasukan, pengeluaran, dan arus kas bersih mingguan pada halaman utama.',
      guideTitle: 'Panduan Interaktif',
      guideDesc:
        'Ingin meninjau ulang cara cepat mencatat transaksi, edit baris, dan Tanya Spendly menggunakan data simulasi sementara?',
      guideReplayBtn: 'Buka Panduan Interaktif',
    },
    tour: {
      bannerText: 'Mode Panduan Interaktif — Data simulasi sementara',
      bannerExit: 'Keluar Panduan',
      stepOf: 'dari',
      steps: {
        dashboardSummary: {
          title: 'Ringkasan Arus Kas & 7 Hari Terakhir',
          description:
            'Di Beranda, total pemasukan, pengeluaran, arus kas bersih, dan perbandingan 7 hari terakhir diperbarui otomatis setiap kali Anda mencatat transaksi.',
        },
        navRecord: {
          title: 'Menu Catat Transaksi',
          description:
            'Klik menu Catat Transaksi kapan saja untuk mencatat pemasukan maupun pengeluaran baru dalam hitungan detik.',
        },
        recordTabs: {
          title: '3 Cara Cepat Mencatat Transaksi',
          description:
            'Pilih Rekam Suara, unggah Foto Struk atau screenshot QRIS/e-wallet/m-banking, atau ketik Catatan Cepat secara santai—bisa sekaligus beberapa transaksi.',
        },
        historyEdit: {
          title: 'Filter Sumber Dana & Edit Langsung di Baris',
          description:
            'Di Riwayat Transaksi, filter berdasarkan sumber dana atau status Perlu Cek, lalu klik Edit / Periksa langsung pada baris untuk memperbaiki nominal, tanggal, atau kategori.',
        },
        askSpendly: {
          title: 'Tanya Spendly: Data Keuangan & Bantuan Aplikasi',
          description:
            'Ajukan pertanyaan tentang pengeluaran, pemasukan, dan sumber dana Anda—atau tanyakan cara menggunakan fitur Spendly kapan saja.',
        },
        navProfile: {
          title: 'Profil, Pengaturan & Ulang Panduan',
          description:
            'Klik kartu Profil untuk membuka Pengaturan & Akun (ubah tema Terang/Gelap, Bahasa ID/EN, sumber dana default, atau ulang panduan ini). Tombol Keluar ada tepat di sebelahnya.',
        },
      },
    },
  },
  en: {
    common: {
      all: 'All',
      save: 'Save',
      saving: 'Saving...',
      cancel: 'Cancel',
      close: 'Close',
      edit: 'Edit',
      delete: 'Delete',
      confirmDeleteShort: 'Delete?',
      back: 'Back',
      next: 'Next',
      skip: 'Skip',
      finish: 'Finish',
      reset: 'Reset',
      transactionsUnit: 'transactions',
      recordsUnit: 'records',
      needsReview: 'Needs Review',
      review: 'Review',
      looksGood: 'Approve',
      today: 'Today',
      noDataYet: 'No data yet',
      none: 'None yet',
      autoHigh: 'Auto High',
      logout: 'Sign Out',
      loggingOut: 'Signing out...',
      logoutShort: 'Sign out',
      sessionExpired: 'Session expired. Please sign in again.',
      dbLoadError: 'Failed to load transactions from the database. Please refresh the page.',
      dbDeleteError: 'Failed to delete transaction from the database.',
      dbVerifyError: 'Failed to verify transaction in the database.',
      dbUpdateError: 'Failed to update transaction in the database.',
      dbClearError: 'Failed to clear transactions from the database.',
      logoutError: 'Failed to sign out. Please try again.',
      closeDbErrorAria: 'Dismiss database error message',
    },
    loading: {
      bootTitle: 'Preparing Spendly...',
      bootSubtitle: 'Checking your session, theme, and language preference',
      authTitle: 'Signing in & syncing your workspace...',
      authSubtitle: 'Loading your profile and securely syncing your records',
    },
    languageModal: {
      badge: 'Language Preference · Preferensi Bahasa',
      title: 'Choose Your Language / Pilih Bahasa Anda',
      subtitle:
        'Pick your preferred language for the interface, interactive guide, and Ask Spendly. You can switch anytime inside Account & Settings.',
      idTitle: 'Bahasa Indonesia',
      idSubtitle: 'Natural Indonesian interface, interactive guide, and Tanya Spendly.',
      enTitle: 'English',
      enSubtitle: 'Full English interface, interactive guide, and Ask Spendly responses.',
      continueBtn: 'Continue · Lanjutkan',
      footerHint: 'Saved automatically on this device',
    },
    auth: {
      eyebrow: 'Daily Personal Finance Tracker',
      headline: 'Record income & expenses in seconds, stored privately per account.',
      subheadline:
        'Simply record a quick voice note, upload a paper receipt or QRIS/e-wallet screenshot, or type naturally. Your entire history stays synced to the cloud.',
      feature1Title: 'Voice, Receipt, QRIS & Quick Text Input',
      feature1Desc:
        'Automatically splits income and expense items, categories, and funding sources in a single submission.',
      feature2Title: '7-Day Summary & Ask Spendly',
      feature2Desc:
        'Monitor weekly net cashflow and ask questions directly about your transactions or how to use Spendly.',
      feature3Title: 'Strict Data Isolation with Supabase PostgreSQL',
      feature3Desc:
        'Every account is protected by authentication and Row Level Security so only you can access your records.',
      footer: 'Spendly · Daily Personal Finance & Cloud Sync',
      tabLogin: 'Sign In',
      tabRegister: 'Create Account',
      tabListAria: 'Switch between sign in and create account',
      loginTitle: 'Sign in to Spendly',
      registerTitle: 'Create Your Spendly Account',
      loginSubtitle: 'Access your transaction history and financial overview from any device.',
      registerSubtitle: 'Start with a clean private ledger dedicated exclusively to your account.',
      emailLabel: 'Email Address',
      emailPlaceholder: 'you@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'At least 6 characters',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter your password',
      showPasswordAria: 'Show password',
      hidePasswordAria: 'Hide password',
      submitLogin: 'Sign In',
      submitRegister: 'Create Account & Start',
      submittingLogin: 'Verifying...',
      submittingRegister: 'Creating account...',
      invalidEmailError: 'Please enter a valid email address first.',
      shortPasswordError: 'Password must be at least 6 characters long.',
      passwordMismatchError: 'Password confirmation does not match. Please double-check.',
      registerCheckEmail:
        'Account created! Please check your inbox for confirmation, or sign in directly on the Sign In tab.',
      toggleThemeLightAria: 'Switch to light theme',
      toggleThemeDarkAria: 'Switch to dark theme',
      changeLanguageLabel: 'EN / ID',
    },
    nav: {
      mainAria: 'Main navigation',
      mobileAria: 'Mobile navigation',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
      beranda: 'Dashboard',
      berandaShort: 'Home',
      catat: 'Record Transaction',
      catatShort: 'Record',
      riwayat: 'Transaction History',
      riwayatShort: 'History',
      analitik: 'Analytics & Summary',
      analitikShort: 'Analytics',
      accountSettings: 'Account & Settings',
      openAccountSettingsTitle: 'Open Account & Settings',
      demoAccount: 'Demo Account',
      mobileRecordBtn: 'Record',
      mobileLogoutAria: 'Sign out of account',
    },
    dashboard: {
      dailySummaryEyebrow: 'Daily Overview',
      subtitle: 'Track income and expenses from voice notes, paper receipts, or digital payment screenshots.',
      ctaRecord: 'Record Transaction',
      needsReviewSinglePrefix: 'You have',
      needsReviewSuffix:
        'transaction(s) marked Needs Review (such as faded receipt digits or unverified amounts).',
      inspectNow: 'Inspect Now',
      emptyBannerTitle: 'Your ledger is clean — ready for your first record!',
      emptyBannerDesc:
        'All records are stored privately in your cloud database. Start by recording a voice note, uploading a receipt/QRIS screenshot, or typing a quick note.',
      emptyBannerCta: 'Record First Transaction',
      weeklyTitle: 'Last 7 Days Summary',
      weeklyRefreshBtn: 'Refresh Summary',
      weeklyRefreshing: 'Updating...',
      weeklyIncome: 'Income (7 Days)',
      weeklyExpense: 'Expenses (7 Days)',
      weeklyNet: 'Net Cashflow',
      weeklySurplus: 'Surplus',
      weeklyDeficit: 'Deficit',
      weeklyLatestNote: 'Latest Weekly Summary',
      weeklyCashflowNote: 'Weekly Cashflow Overview',
      kpiIncome: 'Total Income',
      kpiExpense: 'Total Expenses',
      kpiNet: 'Net Cashflow',
      kpiTopCategory: 'Top Spending Category',
      kpiRecordsOf: 'income entries',
      kpiTotalRecords: 'total records logged',
      kpiPositiveCashflow: 'Positive cashflow balance',
      kpiExpenseHigher: 'Expenses exceed income',
      kpiOfTotalExpense: 'of total expenses',
      kpiNoExpenseYet: 'No expenses recorded yet',
      chartTitle: 'Expense Breakdown by Category',
      chartSubtitle: 'Automatic spending share across expense categories',
      chartDetailLink: 'Details',
      chartEmpty: 'Record your first expense to view category breakdown.',
      chartCenterLabel: 'Expenses',
      highlightsTitle: 'Financial Highlights',
      highlightsFavoriteMode: 'Preferred Input',
      highlightsTopFunding: 'Top Funding Source',
      highlightsCta: 'Ask Spendly & Analytics',
      recentTitle: 'Recent Transactions',
      recentSubtitle: 'Latest 5 entries with funding source and transaction type tags',
      recentSeeAll: 'View All',
      recentEmptyTitle: 'No transactions saved yet',
      recentEmptyDesc:
        'Record your first transaction via voice, receipt/QRIS screenshot, or a quick text note.',
      recentEmptyCta: 'Record First Transaction',
      weeklyErrorFallback: 'Failed to refresh weekly summary. Please try again.',
    },
    capture: {
      eyebrow: 'Quick Entry',
      title: 'Record Transaction',
      subtitle:
        'Record a casual voice note, upload a paper receipt or QRIS/e-wallet/m-banking screenshot, or type a quick note for both income and expenses at once.',
      viewAllHistory: 'View Full History',
      resultsTitle: 'Recorded Transactions',
      resultsEmptySub: 'Income and expenses you just logged will appear here immediately',
      resultsCountSuffix: 'item(s) saved — click Edit to adjust inline',
      emptyTitle: 'No new transactions in this session yet',
      emptyDesc:
        'Submit a voice note, paper receipt / QRIS screenshot, or quick text on the left. Every saved item can be edited right here.',
      manageInHistory: 'Manage in Transaction History',
      itemRequiredError: 'Item name cannot be empty.',
      amountPositiveError: 'Amount must be greater than Rp 0.',
      dateInvalidError: 'Invalid date format.',
      saveRowError: 'Failed to save transaction changes.',
      panelTitle: 'Choose Input Method',
      panelSubtitle: 'Log expenses & income via voice, receipt/payment proof, or text',
      tabAudio: 'Voice Note',
      tabReceipt: 'Receipt / Payment Proof',
      tabText: 'Quick Text',
      audioIntro:
        'Speak naturally about your income and expenses along with payment methods (e.g., "Received 500k bank transfer, bought iced latte 25k via QRIS and parking 2k cash").',
      audioStop: 'Stop Recording',
      audioRecord: 'Start Voice Recording',
      audioUpload: 'Upload Audio File',
      audioRecordingStatus: 'Recording audio... speak naturally as usual.',
      audioFileReady: 'Audio ready to process',
      audioRemoveAria: 'Remove audio recording',
      audioAnalyzeBtn: 'Record from Audio',
      audioAnalyzing: 'Processing voice recording...',
      audioBrowserUnsupported:
        'This browser does not support direct microphone recording. Please upload an audio file (.mp3, .wav, .m4a, .webm).',
      audioMicDenied:
        'Microphone permission denied. Enable microphone access in your browser or upload an audio file.',
      audioMicNotFound: 'No microphone detected on this device. Please upload an audio file.',
      audioMicFailed: 'Could not access microphone. Please retry or upload an audio file.',
      audioEmptyBlob: 'Recording was empty. Try recording for at least 1-2 seconds.',
      audioRecordFail: 'Something went wrong while recording audio. Please try again.',
      audioTooLarge: 'Audio file exceeds the 10 MB size limit.',
      audioFormatUnsupported:
        'Unsupported audio format. Please use .webm, .wav, .mp3, .m4a, or .ogg.',
      audioSuccessPrefix: 'Successfully recorded and saved',
      audioSuccessSuffix: 'transaction(s) from voice note.',
      audioNoTx:
        'No transactions were detected in the audio. Try stating the item and amount more clearly.',
      receiptIntro:
        'Supports paper receipts (including faded or creased thermal receipts) and digital payment screenshots (QRIS, GoPay, OVO, DANA, ShopeePay, SeaBank, BCA/Mandiri/BRI/BNI m-banking).',
      receiptDropTitle: 'Drag & drop a receipt photo or QRIS/e-wallet screenshot here',
      receiptDropSub: 'JPG, PNG, or WEBP (max 10 MB · oversized photos are optimized automatically)',
      receiptTakePhoto: 'Take Photo',
      receiptPickFile: 'Choose Image / Screenshot',
      receiptTooLarge: 'Image file exceeds the 10 MB limit.',
      receiptInvalidType: 'Unsupported image format. Please use JPG, PNG, or WEBP.',
      receiptCompressing: 'Optimizing image size for fast reading...',
      receiptPreviewFailed: 'Preview could not be rendered, but the file is ready to process.',
      receiptChangeBtn: 'Change Image',
      receiptNoteLabel: 'Optional note',
      receiptNotePlaceholder: 'e.g. Paid via GoPay QRIS, or incoming client transfer',
      receiptAnalyzeBtn: 'Read Receipt / Proof',
      receiptAnalyzing: 'Reading receipt / payment proof...',
      receiptSuccessPrefix: 'Successfully recorded and saved',
      receiptSuccessSuffix: 'transaction(s) from receipt / payment proof.',
      receiptNoTx:
        'No transaction items were detected in that image. Try uploading a brighter, clearer photo.',
      textLabel: 'Write your daily income or expenses',
      textPlaceholder:
        'Type casually like a chat, e.g.: "Received 500k via BCA transfer, bought chicken rice 18k with QRIS and parking 2k cash"',
      textExamplesTitle: 'One-click examples (mixed income, expenses & funding sources):',
      textCharUnit: 'chars',
      textSubmitBtn: 'Save Transactions',
      textSubmitting: 'Processing transactions...',
      textEmptyError: 'Please write your income or expense note first.',
      textSuccessPrefix: 'Successfully recorded and saved',
      textSuccessSuffix: 'transaction(s) from quick note.',
      textNoTx:
        'No transactions detected yet. Make sure to include an item name and Rupiah amount.',
      quickPromptExamples: [
        'Received 500k allowance via BCA transfer, bought chicken rice 18k with QRIS and parking 2k cash',
        'Iced palm sugar latte 28k via GoPay, fuel refill 35k cash, and mineral water gallon 21k',
        'Paid electricity token 100k via BCA m-banking, convenience store groceries 47,500 debit, ride-hailing 10k',
      ],
    },
    history: {
      eyebrow: 'Personal Cashflow Ledger',
      title: 'Transaction History',
      subtitle:
        'Search, filter by type, category, or funding source, edit directly inline, and export to CSV.',
      exportCsv: 'Export CSV',
      clearData: 'Clear Data',
      recordNew: 'Record New',
      searchLabel: 'Search transactions',
      searchPlaceholder: 'Search item, category, funding source, or notes...',
      filterCategoryAria: 'Filter by category',
      filterFundingAria: 'Filter by funding source',
      filterTypeAria: 'Filter by transaction type',
      filterSourceAria: 'Filter by input method',
      expenseGroup: 'Expenses',
      incomeGroup: 'Income',
      showingPrefix: 'Showing',
      showingOf: 'of',
      filteredIn: 'In:',
      filteredOut: 'Out:',
      emptyTitle: 'No transactions recorded yet',
      emptyDesc:
        'Log income or expenses via voice recording, receipt / payment proof photo, or quick text on the Record Transaction page.',
      emptyCta: 'Record First Transaction',
      noMatchTitle: 'No transactions match your current filters',
      noMatchDesc:
        'Try adjusting your search query or resetting category, type, and funding source filters.',
      resetFilterBtn: 'Reset Filters',
      colDate: 'Date',
      colTransaction: 'Transaction',
      colCategory: 'Category',
      colFunding: 'Funding Source',
      colInput: 'Input',
      colStatus: 'Status',
      colAmount: 'Amount (Rp)',
      colActions: 'Actions',
      editDateAria: 'Edit date',
      editItemAria: 'Edit transaction item',
      editCategoryAria: 'Edit category',
      editFundingAria: 'Edit funding source',
      editAmountAria: 'Edit Rupiah amount',
      editTxTitle: 'Edit directly in this row',
      inspectTxTitle: 'Edit & verify directly in this row',
      verifyTxTitle: 'Mark as verified',
      deleteTxTitle: 'Delete transaction',
      clearModalTitle: 'Clear All Transactions?',
      clearModalDescPrefix: 'This will permanently remove all',
      clearModalDescSuffix:
        'transactions stored in your account. Export a CSV copy first if you still need this data.',
      clearModalConfirm: 'Yes, Clear All',
      clearModalClearing: 'Clearing...',
      editModalVerifyTitle: 'Inspect & Verify Transaction',
      editModalEditTitle: 'Edit Transaction Details',
      editModalMetaPrefix: 'Input:',
      editModalMetaStatus: 'Current status:',
      editModalNotePrefix: 'Note:',
      editModalNeedsReviewFallback:
        'This item is marked Needs Review. Double-check the type, item name, funding source, category, and Rupiah amount.',
      editModalTypeLabel: 'Transaction Type',
      editModalItemLabel: 'Item Name / Description',
      editModalItemPlaceholder: 'e.g. Iced Latte & Croissant',
      editModalAmountLabel: 'Amount (Rp)',
      editModalDateLabel: 'Date',
      editModalCategoryLabel: 'Category',
      editModalFundingLabel: 'Funding Source',
      editModalNotesLabel: 'Notes (optional)',
      editModalNotesPlaceholder: 'Add a brief note if needed',
      editModalVerifyCheckbox: 'Mark this transaction as verified (Status: High)',
      editModalSaveBtn: 'Save Changes',
      editModalDeleteBtn: 'Delete Transaction',
      editModalDeleting: 'Deleting...',
    },
    analytics: {
      eyebrow: 'Reports & Insights',
      title: 'Analytics & Summary',
      subtitle:
        'Ask directly about your finances or how to use Spendly, track daily trends, and review funding source distribution.',
      askTitle: 'Ask Spendly',
      askSubtitle:
        'Ask questions about your spending, income, funding sources, or how to use any feature in Spendly.',
      clearChat: 'Clear Chat',
      quickQuestionsLabel: 'One-click questions:',
      quickQuestions: [
        'Where did I spend the most this week?',
        'How much did I spend via QRIS / E-Wallet?',
        'Compare my income and expenses over the last 7 days',
        'How do I record transactions using a receipt or QRIS screenshot?',
      ],
      askPlaceholder:
        'Ask about your finances or how to use Spendly, e.g. "How do I edit a transaction?"',
      askSend: 'Send',
      askLoading: 'Preparing answer...',
      askSessionNote:
        'Chat stays active while you are on this page and clears automatically when you leave.',
      askEmptyError: 'Please enter a question first.',
      askFallbackError: 'Could not reach Ask Spendly. Please try again.',
      emptyBannerTitle: 'Charts will appear once you record your first transaction',
      emptyBannerDesc:
        'You can still ask how Spendly works using Ask Spendly above, or jump straight to recording your first transaction.',
      emptyBannerCta: 'Record First Transaction',
      trendTitle: 'Daily Cashflow Trend',
      trendSubtitle: 'Daily comparison of income and expenses (Rupiah)',
      trendTooltipIncome: 'Income',
      trendTooltipExpense: 'Expenses',
      fundingTitle: 'Funding Source Breakdown',
      fundingSubtitle: 'Spending and activity share across payment methods',
      fundingExpenseShare: 'spending',
      fundingIncomePrefix: 'In:',
      categoryTitle: 'Spending by Category',
      categorySubtitle: 'Sorted from highest total expense',
      categoryEmpty: 'No expense records to analyze yet.',
      methodsTitle: 'Input Method Usage',
      methodsSubtitle: 'How often you record via Voice, Receipt/QRIS, and Text',
      methodVoiceDesc: 'Live microphone recording or audio upload',
      methodReceiptDesc: 'Paper receipts & QRIS/e-wallet screenshots',
      methodTextDesc: 'Quick natural-language text notes',
      summaryCardTitle: 'Financial Summary',
      observationsLabel: 'Key Observations',
      avgExpensePrefix: 'Average expense:',
      avgExpenseSuffix: '/ transaction',
    },
    account: {
      eyebrow: 'Account & App Preferences',
      title: 'Account & Settings',
      subtitle:
        'Manage your profile, password, theme appearance, language, default funding source, and workspace preferences.',
      sectionAccount: 'Account',
      sectionAccountSub: 'Profile & Security',
      activeSessionBadge: 'Active Session',
      memberSincePrefix: 'Joined',
      rlsProtected: 'Isolated Data (RLS)',
      usernameTitle: 'Update Display Name',
      usernameDesc: 'Shown in the sidebar profile card and your daily greeting on the Dashboard.',
      registeredEmailLabel: 'Registered Email',
      usernameFieldLabel: 'Username / Display Name',
      usernamePlaceholder: 'e.g. Alex Rivera',
      usernameHintPrefix: '2–40 characters. Used for personal greetings like',
      usernameSaveBtn: 'Save Display Name',
      usernameSaving: 'Saving...',
      usernameTooShort: 'Username must be at least 2 characters long.',
      usernameTooLong: 'Username can be at most 40 characters long.',
      usernameUnchanged: 'Username is unchanged from your current value.',
      usernameSuccess: 'Display name updated. Your greeting and profile reflect it right away.',
      usernameFail: 'Failed to update display name. Please try again.',
      passwordTitle: 'Change Password',
      passwordDesc: 'Use at least 6 characters to keep your account protected.',
      newPasswordLabel: 'New Password',
      newPasswordPlaceholder: 'At least 6 characters',
      confirmPasswordLabel: 'Confirm New Password',
      confirmPasswordPlaceholder: 'Re-enter your new password',
      passwordSaveBtn: 'Update Password',
      passwordSaving: 'Updating...',
      passwordTooShort: 'New password must be at least 6 characters long.',
      passwordMismatch: 'New password confirmation does not match. Please double-check.',
      passwordDemoBlocked:
        'Demo account password cannot be modified so it remains accessible for evaluation.',
      passwordSuccess: 'Account password updated successfully.',
      passwordFail: 'Failed to update password. Please try again.',
      sectionSettings: 'App Settings',
      sectionSettingsSub: 'Theme, Language, Defaults & Guide',
      prefsSavedNotice: 'Preferences saved automatically',
      themeTitle: 'Appearance / Theme',
      themeDesc: 'Choose the interface theme most comfortable for your eyes.',
      themeLightTitle: 'Light',
      themeLightDesc: 'Clean & crisp for daytime use',
      themeDarkTitle: 'Dark',
      themeDarkDesc: 'Easy on the eyes at night',
      languageTitle: 'Language / Bahasa',
      languageDesc:
        'Switch the entire interface, interactive walkthrough, and Ask Spendly language immediately.',
      languageIdDesc: 'Natural Indonesian interface & responses',
      languageEnDesc: 'Full English interface & Ask Spendly responses',
      fundingTitle: 'Default Funding Source',
      fundingDesc:
        'Applied automatically whenever a note, voice clip, or receipt omits the payment method.',
      fundingActivePrefix: 'Active default funding source:',
      prefsExtraTitle: 'Additional Preferences',
      prefsExtraDesc: 'Customize Dashboard layout and delete confirmation safeguards.',
      confirmDeleteTitle: 'Confirm before deleting transactions',
      confirmDeleteDesc:
        'Show a quick inline confirmation in the table row before permanently deleting a record.',
      showWeeklyTitle: 'Show 7-day summary on Dashboard',
      showWeeklyDesc:
        'Display the weekly income, expense, and net cashflow summary card on your main Dashboard.',
      guideTitle: 'Interactive Guide',
      guideDesc:
        'Want a hands-on refresher of quick recording, inline editing, and Ask Spendly using temporary preview data?',
      guideReplayBtn: 'Replay Interactive Guide',
    },
    tour: {
      bannerText: 'Interactive Guide Mode — Temporary preview data',
      bannerExit: 'Exit Guide',
      stepOf: 'of',
      steps: {
        dashboardSummary: {
          title: 'Cashflow & Last 7 Days Overview',
          description:
            'On the Dashboard, your total income, expenses, net cashflow, and 7-day breakdown update automatically every time you record a transaction.',
        },
        navRecord: {
          title: 'Record Transaction Shortcut',
          description:
            'Click Record Transaction anytime to log new income or expenses in seconds.',
        },
        recordTabs: {
          title: '3 Fast Ways to Record Transactions',
          description:
            'Pick Voice Note, upload a Receipt / QRIS / e-wallet screenshot, or type Quick Text naturally—even multiple items at once.',
        },
        historyEdit: {
          title: 'Funding Filters & Inline Row Editing',
          description:
            'In Transaction History, filter by funding source or Needs Review status, then click Edit / Review right on any row to refine amounts, dates, or categories.',
        },
        askSpendly: {
          title: 'Ask Spendly: Finances & App Help',
          description:
            'Ask anything about your spending, income, and funding sources—or ask how to use any Spendly feature at any time.',
        },
        navProfile: {
          title: 'Profile, Settings & Guide Replay',
          description:
            'Click your Profile card to open Account & Settings (switch Light/Dark theme, ID/EN language, default funding source, or replay this guide). Sign Out sits neatly beside it.',
        },
      },
    },
  },
};
