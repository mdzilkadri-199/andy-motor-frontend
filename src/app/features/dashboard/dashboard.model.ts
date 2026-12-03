export interface DashboardSummary {
  pendapatanHariIni: number;
  transaksiHariIni: number;
  servisHariIni: number;
  stokMenipis: number;
}

export type ServiceStatus = 'Menunggu' | 'Dikerjakan' | 'Selesai';

export interface ServiceSummary {
  noServis: string;
  pelanggan: string;
  kendaraan: string;
  keluhan: string;
  mekanik: string;
  status: ServiceStatus;
}

export type TransactionType = 'Penjualan' | 'Servis';

export interface RecentTransaction {
  noTransaksi: string;
  pelanggan: string;
  jenis: TransactionType;
  total: number;
  metode: string;
  waktu: string;
}

export type StockStatus = 'Menipis' | 'Habis';

export interface LowStockItem {
  sparepart: string;
  stok: number;
  minimum: number;
  status: StockStatus;
}