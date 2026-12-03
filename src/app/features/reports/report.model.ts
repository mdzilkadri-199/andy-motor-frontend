import { Sale } from '../sales/sale.model';
import { ServiceOrder, ServiceOrderStatus } from '../service-orders/service-order.model';

export const PERIOD_OPTIONS = [
  'Hari ini',
  '7 hari terakhir',
  'Bulan ini',
  'Rentang tanggal',
] as const;

export type PeriodOption = (typeof PERIOD_OPTIONS)[number];

// from: awal hari pertama (termasuk). to: awal hari setelah hari terakhir (tidak termasuk).
export interface DateRange {
  from: Date;
  to: Date;
}

export type RangeResult =
  | { ok: true; range: DateRange }
  | { ok: false; message: string };

export interface ReportSummary {
  salesCount: number;
  salesTotal: number;
  serviceCount: number;
  serviceValue: number;
  serviceJobs: number;
  serviceParts: number;
  paymentsCount: number;
  paymentsTotal: number;
  paymentsCash: number;
  paymentsTransfer: number;
  receivable: number;
  cashIn: number;
}

export interface ServiceStatusCount {
  status: ServiceOrderStatus;
  count: number;
}

export interface ServiceReport {
  orders: ServiceOrder[]; // semua status pada periode
  statusCounts: ServiceStatusCount[];
  // Total di bawah hanya menghitung servis yang tidak dibatalkan.
  jobsTotal: number;
  partsTotal: number;
  valueTotal: number;
}

export interface SparepartUsageRow {
  sparepartId: number;
  code: string;
  name: string;
  soldQty: number;
  serviceQty: number;
  totalQty: number;
  value: number;
}

export interface SalesReport {
  sales: Sale[];
  total: number;
}

export function emptySummary(): ReportSummary {
  return {
    salesCount: 0,
    salesTotal: 0,
    serviceCount: 0,
    serviceValue: 0,
    serviceJobs: 0,
    serviceParts: 0,
    paymentsCount: 0,
    paymentsTotal: 0,
    paymentsCash: 0,
    paymentsTransfer: 0,
    receivable: 0,
    cashIn: 0,
  };
}

export function emptyServiceReport(): ServiceReport {
  return {
    orders: [],
    statusCounts: [],
    jobsTotal: 0,
    partsTotal: 0,
    valueTotal: 0,
  };
}