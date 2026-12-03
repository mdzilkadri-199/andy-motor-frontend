import { Injectable, inject } from '@angular/core';
import { Payment } from '../../features/payments/payment.model';
import {
  DateRange,
  PeriodOption,
  RangeResult,
  ReportSummary,
  SalesReport,
  ServiceReport,
  SparepartUsageRow,
} from '../../features/reports/report.model';
import { Sale } from '../../features/sales/sale.model';
import {
  SERVICE_ORDER_STATUSES,
  ServiceOrder,
} from '../../features/service-orders/service-order.model';
import { PaymentStore } from './payment-store';
import { SaleStore } from './sale-store';
import { ServiceOrderStore } from './service-order-store';

// Menghitung laporan dari data store yang sudah ada. Service ini hanya membaca,
// tidak menyimpan data apa pun.
@Injectable({
  providedIn: 'root',
})
export class ReportService {
  private sales = inject(SaleStore);
  private orders = inject(ServiceOrderStore);
  private payments = inject(PaymentStore);

  // ---------- Periode ----------
  resolveRange(period: PeriodOption, customFrom: string, customTo: string): RangeResult {
    const today = this.startOfDay(new Date());

    switch (period) {
      case 'Hari ini':
        return { ok: true, range: { from: today, to: this.addDays(today, 1) } };
      case '7 hari terakhir':
        return {
          ok: true,
          range: { from: this.addDays(today, -6), to: this.addDays(today, 1) },
        };
      case 'Bulan ini':
        return {
          ok: true,
          range: {
            from: new Date(today.getFullYear(), today.getMonth(), 1),
            to: new Date(today.getFullYear(), today.getMonth() + 1, 1),
          },
        };
      default: {
        const from = this.parseDate(customFrom);
        const to = this.parseDate(customTo);
        if (!from || !to) {
          return { ok: false, message: 'Pilih tanggal mulai dan tanggal akhir.' };
        }
        if (from.getTime() > to.getTime()) {
          return { ok: false, message: 'Tanggal mulai tidak boleh setelah tanggal akhir.' };
        }
        return { ok: true, range: { from, to: this.addDays(to, 1) } };
      }
    }
  }

  describeRange(range: DateRange): string {
    const first = this.formatDate(range.from);
    const last = this.formatDate(this.addDays(range.to, -1));
    return first === last ? first : `${first} - ${last}`;
  }

  // ---------- Data per periode ----------
  salesIn(range: DateRange): Sale[] {
  return this.sales.all.filter(
    (sale) => sale.status !== 'cancelled' && this.inRange(sale.date, range),
  );
}

  // Semua status.
  ordersIn(range: DateRange): ServiceOrder[] {
    return this.orders.all.filter((order) => this.inRange(order.date, range));
  }

  // Servis yang dibatalkan tidak dihitung sebagai nilai servis.
  private activeOrdersIn(range: DateRange): ServiceOrder[] {
    return this.ordersIn(range).filter((order) => order.status !== 'Dibatalkan');
  }

  paymentsIn(range: DateRange): Payment[] {
    return this.payments.all.filter((payment) => this.inRange(payment.date, range));
  }

  // ---------- Laporan ----------
  summary(range: DateRange): ReportSummary {
    const sales = this.salesIn(range);
    const orders = this.activeOrdersIn(range);
    const payments = this.paymentsIn(range);

    const salesTotal = this.sum(sales.map((s) => s.total));
    const serviceJobs = this.sum(orders.map((o) => o.serviceTotal));
    const serviceParts = this.sum(orders.map((o) => o.partsTotal));
    const paymentsTotal = this.sum(payments.map((p) => p.amount));

    return {
      salesCount: sales.length,
      salesTotal,
      serviceCount: orders.length,
      serviceValue: serviceJobs + serviceParts,
      serviceJobs,
      serviceParts,
      paymentsCount: payments.length,
      paymentsTotal,
      paymentsCash: this.sum(payments.filter((p) => p.method === 'Tunai').map((p) => p.amount)),
      paymentsTransfer: this.sum(
        payments.filter((p) => p.method === 'Transfer').map((p) => p.amount),
      ),
      // Sisa tagihan saat ini dari servis yang dibuat pada periode.
     receivable: this.sum(
  orders.filter((o) => o.status === 'Selesai').map((o) => this.payments.remaining(o)),
),
      cashIn: salesTotal + paymentsTotal,
    };
  }

  salesReport(range: DateRange): SalesReport {
    const sales = this.salesIn(range);
    return { sales, total: this.sum(sales.map((s) => s.total)) };
  }

  serviceReport(range: DateRange): ServiceReport {
    const orders = this.ordersIn(range);
    const active = orders.filter((order) => order.status !== 'Dibatalkan');
    const jobsTotal = this.sum(active.map((o) => o.serviceTotal));
    const partsTotal = this.sum(active.map((o) => o.partsTotal));

    return {
      orders,
      statusCounts: SERVICE_ORDER_STATUSES.map((status) => ({
        status,
        count: orders.filter((o) => o.status === status).length,
      })),
      jobsTotal,
      partsTotal,
      valueTotal: jobsTotal + partsTotal,
    };
  }

  // Sparepart yang keluar lewat penjualan dan servis (servis dibatalkan tidak
  // dihitung). Nilai memakai harga jual saat transaksi.
  usage(range: DateRange): SparepartUsageRow[] {
    const rows = new Map<number, SparepartUsageRow>();

    const rowFor = (sparepartId: number, code: string, name: string): SparepartUsageRow => {
      let row = rows.get(sparepartId);
      if (!row) {
        row = { sparepartId, code, name, soldQty: 0, serviceQty: 0, totalQty: 0, value: 0 };
        rows.set(sparepartId, row);
      }
      return row;
    };

    for (const sale of this.salesIn(range)) {
      for (const item of sale.items) {
        const row = rowFor(item.sparepartId, item.code, item.name);
        row.soldQty += item.quantity;
        row.totalQty += item.quantity;
        row.value += item.subtotal;
      }
    }

    for (const order of this.activeOrdersIn(range)) {
      for (const part of order.parts) {
        const row = rowFor(part.sparepartId, part.code, part.name);
        row.serviceQty += part.quantity;
        row.totalQty += part.quantity;
        row.value += part.subtotal;
      }
    }

    return [...rows.values()].sort(
      (a, b) => b.totalQty - a.totalQty || a.name.localeCompare(b.name),
    );
  }

  // ---------- Util tanggal ----------
  private inRange(iso: string, range: DateRange): boolean {
    const time = new Date(iso).getTime();
    return time >= range.from.getTime() && time < range.to.getTime();
  }

  private sum(values: number[]): number {
    return values.reduce((total, value) => total + value, 0);
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  // Menerima "yyyy-mm-dd" (nilai input type="date"); hasil null kalau tidak valid.
  private parseDate(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
    if (!match) {
      return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    const valid =
      date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    return valid ? date : null;
  }

  private formatDate(date: Date): string {
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}