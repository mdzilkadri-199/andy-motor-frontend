import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../shared/page-header/page-header';
import { Modal } from '../../shared/modal/modal';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Toast } from '../../shared/toast/toast';
import { RupiahPipe } from '../../shared/pipes/rupiah-pipe';
import { CustomerStore } from '../../core/services/customer-store';
import { ServiceOrderStore } from '../../core/services/service-order-store';
import { apiErrorMessage } from '../../core/utils/api';
import { CustomerForm } from './customer-form/customer-form';
import { Customer, CustomerFormValue } from './customer.model';
import { ServiceOrder } from '../service-orders/service-order.model';

const PAGE_SIZE = 5;

@Component({
  selector: 'app-customers',
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    Modal,
    ConfirmDialog,
    Toast,
    RupiahPipe,
    CustomerForm,
  ],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
})
export class Customers implements OnInit {
  searchTerm = '';
  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  editingCustomer: Customer | null = null;
  saving = false;

  isDetailOpen = false;
  selectedCustomer: Customer | null = null;

  isOrderDetailOpen = false;
  selectedOrder: ServiceOrder | null = null;
  loadingOrderDetail = false;

  isConfirmOpen = false;
  customerToDelete: Customer | null = null;
  deleting = false;

  toastMessage: string | null = null;

  constructor(
    private customerStore: CustomerStore,
    private serviceOrderStore: ServiceOrderStore,
  ) {}

  ngOnInit(): void {
    this.customerStore.load();
    this.serviceOrderStore.load();
  }

  get customers(): Customer[] {
    return this.customerStore.customers;
  }

  get loading(): boolean {
    return this.customerStore.loading;
  }

  get loadError(): string | null {
    return this.customerStore.loadError;
  }

  get filteredCustomers(): Customer[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) {
      return this.customers;
    }
    return this.customers.filter(
      (customer) =>
        customer.name.toLowerCase().includes(term) ||
        customer.phone.includes(term),
    );
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredCustomers.length / this.pageSize));
  }

  get pagedCustomers(): Customer[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredCustomers.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get customerServiceOrders(): ServiceOrder[] {
    if (!this.selectedCustomer) {
      return [];
    }
    return this.serviceOrderStore.all.filter(
      (order) => order.customerId === this.selectedCustomer!.id,
    );
  }

  reload(): void {
    this.customerStore.load();
  }

  onSearchChange(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.currentPage = page;
  }

  openAddForm(): void {
    this.editingCustomer = null;
    this.isFormOpen = true;
  }

  openEditForm(customer: Customer): void {
    this.editingCustomer = customer;
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.editingCustomer = null;
  }

  onFormSave(value: CustomerFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;

    const editing = this.editingCustomer;
    const request$ = editing
      ? this.customerStore.update(editing.id, value)
      : this.customerStore.add(value);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.toastMessage = editing
          ? 'Data pelanggan berhasil diperbarui.'
          : 'Pelanggan berhasil ditambahkan.';
        this.closeForm();
      },
      error: (err) => {
        this.saving = false;
        this.toastMessage = `Gagal menyimpan: ${apiErrorMessage(err)}`;
      },
    });
  }

  openDetail(customer: Customer): void {
    this.selectedCustomer = customer;
    this.isDetailOpen = true;
  }

  closeDetail(): void {
    this.isDetailOpen = false;
    this.selectedCustomer = null;
    this.closeOrderDetail();
  }

  openOrderDetail(order: ServiceOrder): void {
    this.selectedOrder = order;
    this.isOrderDetailOpen = true;
    this.loadingOrderDetail = true;

    this.serviceOrderStore.loadDetail(order.id).subscribe({
      next: (detail) => {
        this.selectedOrder = detail;
        this.loadingOrderDetail = false;
      },
      error: (err) => {
        this.loadingOrderDetail = false;
        this.toastMessage = `Gagal memuat detail servis: ${apiErrorMessage(err)}`;
      },
    });
  }

  closeOrderDetail(): void {
    this.isOrderDetailOpen = false;
    this.selectedOrder = null;
    this.loadingOrderDetail = false;
  }

  askDelete(customer: Customer): void {
    this.customerToDelete = customer;
    this.isConfirmOpen = true;
  }

  cancelDelete(): void {
    this.isConfirmOpen = false;
    this.customerToDelete = null;
  }

  confirmDelete(): void {
    if (!this.customerToDelete || this.deleting) {
      return;
    }
    this.deleting = true;

    this.customerStore.remove(this.customerToDelete.id).subscribe({
      next: () => {
        this.deleting = false;
        this.toastMessage = 'Pelanggan berhasil dihapus.';
        this.isConfirmOpen = false;
        this.customerToDelete = null;

        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
        }
      },
      error: (err) => {
        this.deleting = false;
        this.toastMessage = `Gagal menghapus: ${apiErrorMessage(err)}`;
        this.isConfirmOpen = false;
        this.customerToDelete = null;
      },
    });
  }
}