export const PAYMENT_METHODS = ['Tunai', 'Transfer'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

// Nama dan harga disimpan server saat transaksi (snapshot). Kode diambil dari
// data sparepart saat ditampilkan, karena server tidak menyimpannya di item.
export interface SaleItem {
  sparepartId: number;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export type SaleStatus = 'completed' | 'cancelled';
export type SalePaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface Sale {
  id: number;
  invoiceNumber: string;
  date: string; // ISO string
  items: SaleItem[]; // pada daftar terisi dari server (Preload); detail memuat ulang
  total: number;
  paymentMethod: string; // 'Tunai' | 'Transfer' | 'QRIS' | 'Debit' | '-' (belum dibayar)
  amountPaid: number;
  change: number;
  status: SaleStatus;
  paymentStatus: SalePaymentStatus;
  paymentId: number | null; // pembayaran aktif terbaru; null jika belum ada / sudah di-void
}

// Satu baris keranjang: hanya id dan jumlah. Nama/harga selalu dibaca dari store.
export interface CartLine {
  sparepartId: number;
  quantity: number;
}

// Penjualan sudah tercatat di server. paymentError terisi jika pembayarannya gagal dicatat.
export interface CheckoutOutcome {
  sale: Sale;
  paymentError?: string;
}