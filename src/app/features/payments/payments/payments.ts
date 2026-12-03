import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Modal } from '../../../shared/modal/modal';
import { Toast } from '../../../shared/toast/toast';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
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
}