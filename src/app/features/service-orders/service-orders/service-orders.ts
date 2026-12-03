import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Modal } from '../../../shared/modal/modal';
import { Toast } from '../../../shared/toast/toast';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { ServiceOrderStore } from '../../../core/services/service-order-store';
import { PaymentStore } from '../../../core/services/payment-store';
import { apiErrorMessage } from '../../../core/utils/api';
import { PaymentStatus } from '../../payments/payment.model';
import { ServiceOrderForm } from '../service-order-form/service-order-form';
import {
  SERVICE_ORDER_STATUSES,
  SERVICE_ORDER_TRANSITIONS,
  ServiceOrder,
  ServiceOrderFormValue,
  ServiceOrderStatus,
} from '../service-order.model';

const PAGE_SIZE = 10;

type StatusFilter = 'Semua' | ServiceOrderStatus;

@Component({
  selector: 'app-service-orders',
  imports: [DatePipe, FormsModule, PageHeader, Modal, Toast, RupiahPipe, ServiceOrderForm],
  templateUrl: './service-orders.html',
  styleUrl: './service-orders.css',
})
export class ServiceOrders {
  private store = inject(ServiceOrderStore);
  private payments = inject(PaymentStore); // riwayat & status bayar

  statusOptions: StatusFilter[] = ['Semua', ...SERVICE_ORDER_STATUSES];

  searchTerm = '';
  statusFilter: StatusFilter = 'Semua';
  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  formError = '';
  saving = false;

  selectedOrderId: number | null = null;
  confirmingCancel = false;
  detailError = '';
  changing = false;

  toastMessage: string | null = null;

  // ---------- Hak akses & status muat ----------
  get loading(): boolean {
    return this.store.loading;
  }

  get loadError(): string | null {
    return this.store.loadError;
  }

  get canCreate(): boolean {
    return this.store.canCreate;
  }

  reload(): void {
    this.store.load();
  }

  // ---------- Daftar ----------
  get orders(): ServiceOrder[] {
    return this.store.all;
  }

  countByStatus(status: ServiceOrderStatus): number {
    return this.orders.filter((o) => o.status === status).length;
  }

  get filteredOrders(): ServiceOrder[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.orders.filter((o) => {
      const matchesSearch =
        !term ||
        o.orderNumber.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.plateNumber.toLowerCase().includes(term);
      const matchesStatus = this.statusFilter === 'Semua' || o.status === this.statusFilter;
      return matchesSearch && matchesStatus;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredOrders.length / this.pageSize));
  }

  get pagedOrders(): ServiceOrder[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredOrders.slice(start, start + this.pageSize);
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

  badgeClass(status: ServiceOrderStatus): string {
    switch (status) {
      case 'Menunggu':
        return 'badge badge-warning';
      case 'Dikerjakan':
        return 'badge badge-progress';
      case 'Selesai':
        return 'badge badge-success';
      default:
        return 'badge badge-error';
    }
  }

  // ---------- Servis baru ----------
  openForm(): void {
    this.formError = '';
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.formError = '';
  }

  onFormSave(value: ServiceOrderFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.formError = '';
    this.store.create(value).subscribe({
      next: (order) => {
        this.saving = false;
        this.toastMessage = `Servis ${order.orderNumber} berhasil dibuat.`;
        this.currentPage = 1;
        this.closeForm();
      },
      error: (err) => {
        this.saving = false;
        this.formError = apiErrorMessage(err, 'Gagal membuat servis.');
      },
    });
  }

  // ---------- Pembayaran (tampilan di detail) ----------
  hasPayment(order: ServiceOrder): boolean {
    return order.paidAmount > 0 || this.payments.hasPayment(order.id);
  }

  paymentStatus(order: ServiceOrder): PaymentStatus {
    return this.payments.statusOf(order);
  }

  paidAmount(order: ServiceOrder): number {
    return this.payments.paidAmount(order.id);
  }

  remainingAmount(order: ServiceOrder): number {
    return this.payments.remaining(order);
  }

  paymentBadgeClass(status: PaymentStatus): string {
    switch (status) {
      case 'Lunas':
        return 'badge badge-success';
      case 'Sebagian':
        return 'badge badge-warning';
      default:
        return 'badge badge-error';
    }
  }

  // ---------- Detail & status ----------
  get selectedOrder(): ServiceOrder | null {
    return this.selectedOrderId === null
      ? null
      : (this.store.getById(this.selectedOrderId) ?? null);
  }

  openDetail(order: ServiceOrder): void {
    this.selectedOrderId = order.id;
    this.confirmingCancel = false;
    this.detailError = '';
    // Muat detail lengkap (item jasa & sparepart) dari server.
    this.store.loadDetail(order.id).subscribe({
      error: (err) => {
        this.detailError = apiErrorMessage(err, 'Gagal memuat detail servis.');
      },
    });
  }

  closeDetail(): void {
    this.selectedOrderId = null;
    this.confirmingCancel = false;
    this.detailError = '';
  }

  // Tombol aksi di detail: semua transisi kecuali pembatalan (punya konfirmasi sendiri).
  progressActions(order: ServiceOrder): ServiceOrderStatus[] {
    return SERVICE_ORDER_TRANSITIONS[order.status].filter((s) => s !== 'Dibatalkan');
  }

  // Pembatalan hanya admin (aturan backend).
  canCancel(order: ServiceOrder): boolean {
    return this.store.isAdmin && SERVICE_ORDER_TRANSITIONS[order.status].includes('Dibatalkan');
  }

  changeStatus(order: ServiceOrder, next: ServiceOrderStatus): void {
    if (this.changing) {
      return;
    }
    this.detailError = '';
    if (next === 'Dibatalkan' && this.hasPayment(order)) {
      this.confirmingCancel = false;
      this.detailError = 'Servis tidak bisa dibatalkan karena sudah ada pembayaran.';
      return;
    }
    this.changing = true;
    this.store.changeStatus(order, next).subscribe({
      next: () => {
  this.changing = false;
  this.confirmingCancel = false;
  this.toastMessage =
    next === 'Dibatalkan'
      ? `Servis ${order.orderNumber} dibatalkan.`
      : `Status servis ${order.orderNumber} menjadi ${next}.`;
},
      error: (err) => {
        this.changing = false;
        this.confirmingCancel = false;
        this.detailError = apiErrorMessage(err, 'Gagal mengubah status servis.');
      },
    });
  }
}