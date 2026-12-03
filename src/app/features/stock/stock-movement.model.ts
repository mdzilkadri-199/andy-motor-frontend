export const MOVEMENT_TYPES = [
  'Stok Awal',
  'Stok Masuk',
  'Penjualan',
  'Pembatalan Penjualan',
  'Servis',
  'Pembatalan Servis',
  'Penyesuaian',
] as const;

export type MovementType = (typeof MOVEMENT_TYPES)[number];

// Nama dan kode sparepart diambil dari data sparepart saat ditampilkan.
// Jika sparepart sudah dihapus, nama jatuh ke "Sparepart #id".
export interface StockMovement {
  id: number;
  date: string; // ISO string
  sparepartId: number;
  code: string;
  name: string;
  type: MovementType;
  change: number; // positif = stok bertambah, negatif = berkurang
  stockAfter: number;
  reference: string; // nomor transaksi/servis, catatan, atau alasan
}

export interface StockReceiveFormValue {
  sparepartId: number;
  quantity: number;
  note: string;
}

export interface StockAdjustFormValue {
  sparepartId: number;
  actualStock: number;
  reason: string;
}

export type StockActionResult =
  | { ok: true; movement: StockMovement }
  | { ok: false; message: string };