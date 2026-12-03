import { PaymentMethod } from '../sales/sale.model';
import { ServiceOrder } from '../service-orders/service-order.model';

export const PAYMENT_STATUSES = ['Belum Dibayar', 'Sebagian', 'Lunas'] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// Satu catatan pembayaran untuk satu transaksi servis (dari server).
export interface Payment {
  id: number;
  receiptNumber: string;
  date: string; // ISO string
  serviceOrderId: number;
  orderNumber: string;
  customerName: string;
  amount: number;
  method: string; // label tampilan: Tunai, Transfer, QRIS, Debit
  note: string;
}

export interface PaymentFormValue {
  serviceOrderId: number;
  amount: number;
  method: PaymentMethod;
  note: string;
}

// Satu baris tagihan: servis beserta ringkasan pembayarannya.
export interface Bill {
  order: ServiceOrder;
  paid: number;
  remaining: number;
  status: PaymentStatus;
}