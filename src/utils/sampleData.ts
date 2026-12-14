import type { ExpenseTransaction } from '../types';
import { offsetIsoDate } from './expenseLogic';

export const SAMPLE_RECEIPT_IMAGE_URL =
  '/src/assets/images/sample_receipt_id_1797060673786.jpg';

export const QUICK_PROMPT_EXAMPLES: readonly string[] = [
  'Dapat kiriman 500rb via transfer bank, terus beli ayam geprek 18rb pakai QRIS dan parkir 2rb tunai',
  'Ngopi susu gula aren 28k pakai GoPay, isi pertalite 35 ribu tunai, dan beli galon 21rb',
  'Bayar token listrik 100rb via m-banking BCA, belanja Indomaret 47.500 debit, sama ojek online ceban',
] as const;

export const TANYA_SPENDLY_SUGGESTIONS: readonly string[] = [
  'Minggu ini paling boros di mana?',
  'Berapa total pengeluaran lewat QRIS / E-Wallet?',
  'Bandingkan pemasukan dan pengeluaran saya 7 hari terakhir',
  'Kalau mau hemat Rp100rb minggu depan, pos apa yang paling realistis dikurangi?',
] as const;

export const INITIAL_AI_INSIGHT =
  'Arus kas 7 hari terakhir masih surplus Rp 918.000 dengan pemasukan Rp 1.200.000 dan pengeluaran Rp 282.000. Pos belanja terbesar ada di Makanan & Minuman (28%), dan terdapat 1 nota pasar bertanda Perlu Cek untuk diverifikasi.';

export function createSampleTransactions(): ExpenseTransaction[] {
  const d0 = offsetIsoDate(0);
  const d1 = offsetIsoDate(1);
  const d2 = offsetIsoDate(2);
  const d3 = offsetIsoDate(3);
  const d4 = offsetIsoDate(4);
  const d5 = offsetIsoDate(5);
  const baseTs = new Date().toISOString();

  return [
    {
      id: 'demo_tx_1',
      type: 'Pengeluaran',
      item: 'Ayam Geprek Sambal Matah',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 18000,
      date: d0,
      confidence: 'Tinggi',
      source: 'Suara',
      notes: 'Warung makan siang dekat kampus bayar QRIS',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_2',
      type: 'Pengeluaran',
      item: 'Es Teh Manis & Parkir Motor',
      category: 'Transportasi',
      funding_source: 'Tunai',
      amount_idr: 7000,
      date: d0,
      confidence: 'Tinggi',
      source: 'Suara',
      notes: 'Es teh goceng + parkir tunai 2rb',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_3',
      type: 'Pengeluaran',
      item: 'Es Kopi Susu Gula Aren & Croissant',
      category: 'Makanan & Minuman',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 60000,
      date: d1,
      confidence: 'Tinggi',
      source: 'Struk',
      notes: 'Bukti QRIS Kopi & Roti Senja terbaca jelas',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_4',
      type: 'Pengeluaran',
      item: 'Belanja Sayur & Telur Pasar Pagi',
      category: 'Belanja Harian',
      funding_source: 'Tunai',
      amount_idr: 42000,
      date: d1,
      confidence: 'Perlu Cek',
      source: 'Struk',
      notes: 'Tulisan nota agak buram pada angka puluhan ribu, mohon verifikasi',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_5',
      type: 'Pemasukan',
      item: 'Kiriman Uang Saku Mingguan',
      category: 'Kiriman & Uang Saku',
      funding_source: 'QRIS / E-Wallet',
      amount_idr: 350000,
      date: d2,
      confidence: 'Tinggi',
      source: 'Suara',
      notes: 'Top-up masuk via GoPay',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_6',
      type: 'Pengeluaran',
      item: 'Isi Bensin Pertalite',
      category: 'Transportasi',
      funding_source: 'Tunai',
      amount_idr: 35000,
      date: d2,
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'SPBU Jl. Sudirman',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_7',
      type: 'Pengeluaran',
      item: 'Paket Data Internet & Biaya Admin',
      category: 'Tagihan & Utilitas',
      funding_source: 'Transfer Bank',
      amount_idr: 67500,
      date: d3,
      confidence: 'Tinggi',
      source: 'Struk',
      notes: 'Screenshot m-Banking BCA (termasuk biaya admin Rp 2.500)',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_8',
      type: 'Pengeluaran',
      item: 'Tiket Bioskop Akhir Pekan',
      category: 'Hiburan & Gaya Hidup',
      funding_source: 'Kartu Debit/Kredit',
      amount_idr: 52500,
      date: d4,
      confidence: 'Sedang',
      source: 'Teks',
      notes: 'Pembayaran kartu debit di loket',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_9',
      type: 'Pemasukan',
      item: 'Fee Desain Landing Page Freelance',
      category: 'Gaji & Freelance',
      funding_source: 'Transfer Bank',
      amount_idr: 850000,
      date: d5,
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'Transfer masuk klien via BCA',
      createdAt: baseTs,
    },
  ];
}
