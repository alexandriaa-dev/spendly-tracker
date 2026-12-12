import type { ExpenseTransaction } from '../types';
import { getTodayIsoDate } from './expenseLogic';

export const SAMPLE_RECEIPT_IMAGE_URL =
  '/src/assets/images/sample_receipt_id_1797060673786.jpg';

export const QUICK_PROMPT_EXAMPLES: readonly string[] = [
  'Tadi beli ayam geprek 18rb, es teh goceng, sama parkir 2rb',
  'Ngopi susu gula aren 28k, isi pertalite 35 ribu, dan beli galon 21rb',
  'Bayar token listrik 100rb, belanja Indomaret 47.500, sama ojek online ceban',
] as const;

export const INITIAL_AI_INSIGHT =
  'Pengeluaran terbesar saat ini ada di kategori Makanan & Minuman (29% dari total Rp 272.000), diikuti Tagihan & Utilitas (24%). Periksa 1 item struk pasar yang bertanda Perlu Cek untuk memastikan nominalnya sesuai.';

function offsetDateIso(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return getTodayIsoDate(date);
}

export function createSampleTransactions(): ExpenseTransaction[] {
  const today = offsetDateIso(0);
  const yesterday = offsetDateIso(1);
  const twoDaysAgo = offsetDateIso(2);
  const baseTs = new Date().toISOString();

  return [
    {
      id: 'demo_tx_1',
      item: 'Ayam Geprek Sambal Matah',
      category: 'Makanan & Minuman',
      amount_idr: 18000,
      date: today,
      confidence: 'Tinggi',
      source: 'Suara',
      notes: 'Warung makan siang dekat kampus',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_2',
      item: 'Es Teh Manis & Parkir Motor',
      category: 'Transportasi',
      amount_idr: 7000,
      date: today,
      confidence: 'Tinggi',
      source: 'Suara',
      notes: 'Es teh goceng + parkir tunai 2rb',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_3',
      item: 'Es Kopi Susu Gula Aren & Croissant',
      category: 'Makanan & Minuman',
      amount_idr: 60000,
      date: today,
      confidence: 'Tinggi',
      source: 'Struk',
      notes: 'Kopi & Roti Senja — struk kasir jelas',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_4',
      item: 'Isi Bensin Pertalite',
      category: 'Transportasi',
      amount_idr: 35000,
      date: yesterday,
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'SPBU Jl. Sudirman',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_5',
      item: 'Belanja Sayur & Telur Pasar Pagi',
      category: 'Belanja Harian',
      amount_idr: 42000,
      date: yesterday,
      confidence: 'Perlu Cek',
      source: 'Struk',
      notes: 'Tulisan nota agak buram pada angka puluhan ribu, mohon verifikasi',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_6',
      item: 'Paket Data Internet Bulanan',
      category: 'Tagihan & Utilitas',
      amount_idr: 65000,
      date: twoDaysAgo,
      confidence: 'Tinggi',
      source: 'Teks',
      notes: 'Perpanjangan kuota 30 hari',
      createdAt: baseTs,
    },
    {
      id: 'demo_tx_7',
      item: 'Tiket Bioskop Akhir Pekan',
      category: 'Hiburan & Gaya Hidup',
      amount_idr: 45000,
      date: twoDaysAgo,
      confidence: 'Sedang',
      source: 'Suara',
      notes: 'Pembayaran QRIS bioskop',
      createdAt: baseTs,
    },
  ];
}
