export const SERVICE_ORDER_STATUSES = [
  'Menunggu',
  'Dikerjakan',
  'Selesai',
  'Dibatalkan',
] as const;

export type ServiceOrderStatus = (typeof SERVICE_ORDER_STATUSES)[number];

// Perpindahan status yang diizinkan. Selesai dan Dibatalkan bersifat final.
export const SERVICE_ORDER_TRANSITIONS: Record<ServiceOrderStatus, ServiceOrderStatus[]> = {
  Menunggu: ['Dikerjakan', 'Dibatalkan'],
  Dikerjakan: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

// Nama dan harga adalah snapshot dari server, jadi riwayat servis tidak
// berubah kalau master data jasa atau sparepart diedit/dihapus kemudian.
export interface ServiceOrderJob {
  serviceItemId: number;
  code: string;
  name: string;
  price: number;
}

export interface ServiceOrderPart {
  sparepartId: number;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface ServiceOrder {
  id: number;
  orderNumber: string;
  date: string; // ISO string
  customerId: number;
  customerName: string;
  vehicleId: number;
  plateNumber: string;
  vehicleLabel: string; // "Merk Tipe"
  complaint: string;
  mechanicId: number | null;
  mechanic: string; // nama untuk tampilan, '-' jika belum ada
  jobs: ServiceOrderJob[];
  parts: ServiceOrderPart[];
  serviceTotal: number;
  partsTotal: number;
  discount: number;
  total: number; // sudah dikurangi diskon
  paidAmount: number;
  status: ServiceOrderStatus;
}

export interface PartLine {
  sparepartId: number;
  quantity: number;
}

export interface ServiceOrderFormValue {
  customerId: number;
  vehicleId: number;
  complaint: string;
  serviceItemIds: number[];
  parts: PartLine[];
}