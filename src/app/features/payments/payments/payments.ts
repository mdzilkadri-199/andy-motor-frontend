import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Modal } from '../../../shared/modal/modal';
import { Toast } from '../../../shared/toast/toast';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { Auth } from '../../../core/services/auth';
import { PaymentStore } from '../../../core/services/payment-store';
import { ServiceOrder } from '../../service-orders/service-order.model';
import { PaymentForm } from '../payment-form/payment-form';
import { apiErrorMessage } from '../../../core/utils/api';
import {
  Bill,
  PAYMENT_STATUSES,
  Payment,
  PaymentFormValue,
  PaymentStatus,
} from '../payment.model';

const PAGE_SIZE = 10;

type StatusFilter = 'Semua' | PaymentStatus;

@Component({
  selector: 'app-payments',
  imports: [DatePipe, FormsModule, PageHeader, Modal, Toast, RupiahPipe, PaymentForm],
  templateUrl: './payments.html',
  styleUrl: './payments.css',
})
export class Payments {
  private store = inject(PaymentStore);
  private auth = inject(Auth);

  statusOptions: StatusFilter[] = ['Semua', ...PAYMENT_STATUSES];

  searchTerm = '';
  statusFilter: StatusFilter = 'Semua';
  currentPage = 1;
  pageSize = PAGE_SIZE;

  payingOrderId: number | null = null;
  formError = '';

  detailOrderId: number | null = null;

  toastMessage: string | null = null;

  // ---------- Ringkasan & daftar ----------
  get bills(): Bill[] {
    return this.store.bills;
  }

  get outstandingTotal(): number {
    return this.bills
      .filter((bill) => bill.order.status === 'Selesai')
      .reduce((sum, bill) => sum + bill.remaining, 0);
  }

  countByStatus(status: PaymentStatus): number {
    return this.bills.filter((bill) => bill.status === status).length;
  }

  get filteredBills(): Bill[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.bills.filter((bill) => {
      const o = bill.order;
      const matchesSearch =
        !term ||
        o.orderNumber.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.plateNumber.toLowerCase().includes(term);
      const matchesStatus = this.statusFilter === 'Semua' || bill.status === this.statusFilter;
      return matchesSearch && matchesStatus;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredBills.length / this.pageSize));
  }

  get pagedBills(): Bill[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredBills.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  onFilterChange(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.currentPage = page;
  }

  badgeClass(status: PaymentStatus): string {
    switch (status) {
      case 'Lunas':
        return 'badge badge-success';
      case 'Sebagian':
        return 'badge badge-warning';
      default:
        return 'badge badge-error';
    }
  }

  // ---------- Data per servis (dipakai di detail) ----------
  paidAmount(order: ServiceOrder): number {
    return this.store.paidAmount(order.id);
  }

  remainingAmount(order: ServiceOrder): number {
    return this.store.remaining(order);
  }

  statusOf(order: ServiceOrder): PaymentStatus {
    return this.store.statusOf(order);
  }

  historyOf(order: ServiceOrder): Payment[] {
    return this.store.getByOrder(order.id);
  }

  // Server hanya menerima pembayaran untuk servis yang sudah Selesai.
  canPay(order: ServiceOrder): boolean {
    return order.status === 'Selesai' && this.store.remaining(order) > 0;
  }

  // ---------- Catat pembayaran ----------
  get payingOrder(): ServiceOrder | null {
    return this.payingOrderId === null
      ? null
      : (this.store.getOrder(this.payingOrderId) ?? null);
  }

  openPay(order: ServiceOrder): void {
    this.detailOrderId = null;
    this.formError = '';
    this.payingOrderId = order.id;
  }

  closePay(): void {
    this.payingOrderId = null;
    this.formError = '';
  }

  saving = false;

  get loading(): boolean {
    return this.store.loading;
  }

  get loadError(): string | null {
    return this.store.loadError;
  }

  reload(): void {
    this.store.reload();
  }

  onPaySave(value: PaymentFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.formError = '';
    this.store.pay(value).subscribe({
      next: (payment) => {
        this.saving = false;
        const order = this.store.getOrder(payment.serviceOrderId);
        const settled = order ? this.store.statusOf(order) === 'Lunas' : false;
        this.toastMessage = settled
          ? `Pembayaran ${payment.receiptNumber} dicatat. Tagihan lunas.`
          : `Pembayaran ${payment.receiptNumber} berhasil dicatat.`;
        this.closePay();
      },
      error: (err) => {
        this.saving = false;
        this.formError = apiErrorMessage(err, 'Gagal mencatat pembayaran.');
      },
    });
  }

  // ---------- Detail ----------
  get detailOrder(): ServiceOrder | null {
    return this.detailOrderId === null
      ? null
      : (this.store.getOrder(this.detailOrderId) ?? null);
  }

  openDetail(order: ServiceOrder): void {
    this.detailOrderId = order.id;
  }

  closeDetail(): void {
    this.detailOrderId = null;
  }

  // ---------- Cetak Nota Tagihan Servis & Kuitansi ----------
  printOrderBill(order: ServiceOrder): void {
    const payments = this.historyOf(order);
    const paid = this.paidAmount(order);
    const remaining = this.remainingAmount(order);
    const payStatus = this.statusOf(order);
    const cashierName = this.auth.getUser()?.name ?? '-';

    const orderItems = (order as ServiceOrder & {
      items?: Array<{ name: string; quantity: number; unitPrice: number; subtotal: number }>;
    }).items;

    const itemSection =
      orderItems && orderItems.length > 0
        ? `
        <div class="divider"></div>
        <div class="bold" style="margin-bottom:4px;">Rincian Servis & Sparepart</div>
        <table>
          <tbody>
            ${orderItems
              .map(
                (item) => `
              <tr>
                <td colspan="2" style="padding-top:3px;font-weight:600;">${this.escapeHtml(item.name)}</td>
              </tr>
              <tr>
                <td style="padding-bottom:3px;border-bottom:1px dashed #ccc;">
                  ${item.quantity} x ${this.formatRp(item.unitPrice)}
                </td>
                <td class="right" style="padding-bottom:3px;border-bottom:1px dashed #ccc;">
                  ${this.formatRp(item.subtotal)}
                </td>
              </tr>
            `,
              )
              .join('')}
          </tbody>
        </table>
      `
        : '';

    const paymentRows =
      payments.length > 0
        ? payments
            .map(
              (p) => `
            <tr>
              <td style="padding:2px 0;">
                ${this.escapeHtml(p.receiptNumber)}<br/>
                <span style="font-size:10px;">${this.formatDate(p.date)} (${this.escapeHtml(p.method)})</span>
              </td>
              <td class="right" style="padding:2px 0;">${this.formatRp(p.amount)}</td>
            </tr>
          `,
            )
            .join('')
        : `<tr><td colspan="2" style="font-size:11px;">Belum ada pembayaran tercatat.</td></tr>`;

    const html = this.buildReceiptHtml(
      `Nota ${order.orderNumber}`,
      `
        <div class="center bold" style="font-size:13px;margin-bottom:4px;">NOTA PEMBAYARAN SERVIS</div>
        <table>
          <tr><td>No. Servis</td><td class="right bold">${this.escapeHtml(order.orderNumber)}</td></tr>
          <tr><td>Pelanggan</td><td class="right">${this.escapeHtml(order.customerName)}</td></tr>
          <tr><td>Kendaraan</td><td class="right">${this.escapeHtml(order.plateNumber)}</td></tr>
          <tr><td>Unit</td><td class="right">${this.escapeHtml(order.vehicleLabel)}</td></tr>
          <tr><td>Status Bayar</td><td class="right bold">${this.escapeHtml(payStatus)}</td></tr>
          <tr><td>Kasir</td><td class="right">${this.escapeHtml(cashierName)}</td></tr>
        </table>

        ${itemSection}

        <div class="divider"></div>
        <div class="bold" style="margin-bottom:4px;">Riwayat Pembayaran</div>
        <table>
          <tbody>${paymentRows}</tbody>
        </table>

        <div class="divider"></div>
        <table>
          <tr>
            <td>Total Tagihan</td>
            <td class="right bold">${this.formatRp(order.total)}</td>
          </tr>
          <tr>
            <td>Sudah Dibayar</td>
            <td class="right">${this.formatRp(paid)}</td>
          </tr>
          <tr class="bold" style="font-size:13px;">
            <td>Sisa Tagihan</td>
            <td class="right">${this.formatRp(remaining)}</td>
          </tr>
        </table>
      `,
    );

    this.triggerPrint(html);
  }

  printPaymentReceipt(order: ServiceOrder, payment: Payment): void {
    const paid = this.paidAmount(order);
    const remaining = this.remainingAmount(order);
    const payStatus = this.statusOf(order);
    const cashierName = this.auth.getUser()?.name ?? '-';

    const noteRow = payment.note
      ? `<tr><td>Catatan</td><td class="right">${this.escapeHtml(payment.note)}</td></tr>`
      : '';

    const html = this.buildReceiptHtml(
      `Kuitansi ${payment.receiptNumber}`,
      `
        <div class="center bold" style="font-size:13px;margin-bottom:4px;">KUITANSI PEMBAYARAN</div>
        <table>
          <tr><td>No. Kuitansi</td><td class="right bold">${this.escapeHtml(payment.receiptNumber)}</td></tr>
          <tr><td>No. Servis</td><td class="right">${this.escapeHtml(order.orderNumber)}</td></tr>
          <tr><td>Waktu</td><td class="right">${this.formatDate(payment.date)}</td></tr>
          <tr><td>Pelanggan</td><td class="right">${this.escapeHtml(order.customerName)}</td></tr>
          <tr><td>Kendaraan</td><td class="right">${this.escapeHtml(order.plateNumber)} (${this.escapeHtml(order.vehicleLabel)})</td></tr>
          <tr><td>Metode</td><td class="right">${this.escapeHtml(payment.method)}</td></tr>
          <tr><td>Kasir</td><td class="right">${this.escapeHtml(cashierName)}</td></tr>
          ${noteRow}
        </table>

        <div class="divider"></div>

        <table>
          <tr class="bold" style="font-size:13px;">
            <td>NOMINAL BAYAR</td>
            <td class="right">${this.formatRp(payment.amount)}</td>
          </tr>
        </table>

        <div class="divider"></div>

        <table>
          <tr>
            <td>Total Tagihan</td>
            <td class="right">${this.formatRp(order.total)}</td>
          </tr>
          <tr>
            <td>Total Terbayar</td>
            <td class="right">${this.formatRp(paid)}</td>
          </tr>
          <tr class="bold">
            <td>Sisa Tagihan</td>
            <td class="right">${this.formatRp(remaining)} (${this.escapeHtml(payStatus)})</td>
          </tr>
        </table>
      `,
    );

    this.triggerPrint(html);
  }

  private buildReceiptHtml(title: string, bodyContent: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${this.escapeHtml(title)}</title>
        <style>
          @page { margin: 4mm; }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            color: #000;
            width: 72mm;
            margin: 0 auto;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; }
          td { vertical-align: top; }
        </style>
      </head>
      <body>
        <div class="center">
          <div class="bold" style="font-size:15px;">BENGKEL ANDY MOTOR</div>
          <div style="font-size:11px;">Penjualan Sparepart & Servis Motor</div>
        </div>
        <div class="divider"></div>
        ${bodyContent}
        <div class="divider"></div>
        <div class="center" style="font-size:11px;margin-top:8px;">
          Terima kasih atas kepercayaan Anda.<br/>
          Simpan nota ini sebagai bukti pembayaran yang sah.
        </div>
      </body>
      </html>
    `;
  }

  private triggerPrint(html: string): void {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();

      iframe.contentWindow?.focus();
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => document.body.removeChild(iframe), 1000);
      }, 150);
    }
  }

  private formatRp(val: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val ?? 0);
  }

  private formatDate(isoDate: string): string {
    return new Date(isoDate).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private escapeHtml(text: string): string {
    return (text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}