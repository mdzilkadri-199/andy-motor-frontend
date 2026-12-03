import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../shared/page-header/page-header';
import { Modal } from '../../shared/modal/modal';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Toast } from '../../shared/toast/toast';
import { BadgeTone, StatusBadge } from '../../shared/status-badge/status-badge';
import { RupiahPipe } from '../../shared/pipes/rupiah-pipe';
import { ServiceItemStore } from '../../core/services/service-item-store';
import { apiErrorMessage } from '../../core/utils/api';
import { ServiceItemForm } from './service-item-form/service-item-form';
import {
  SERVICE_CATEGORIES,
  ServiceCategory,
  ServiceItem,
  ServiceItemFormValue,
} from './service-item.model';

const PAGE_SIZE = 10;

type StatusFilter = 'Semua' | 'Aktif' | 'Nonaktif';

@Component({
  selector: 'app-service-items',
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    Modal,
    ConfirmDialog,
    Toast,
    StatusBadge,
    RupiahPipe,
    ServiceItemForm,
  ],
  templateUrl: './service-items.html',
  styleUrl: './service-items.css',
})
export class ServiceItems {
  private store = inject(ServiceItemStore);

  categories = SERVICE_CATEGORIES;
  statusOptions: StatusFilter[] = ['Semua', 'Aktif', 'Nonaktif'];

  searchTerm = '';
  categoryFilter: ServiceCategory | '' = '';
  statusFilter: StatusFilter = 'Semua';

  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  editingItem: ServiceItem | null = null;
  saving = false;

  isDetailOpen = false;
  selectedItem: ServiceItem | null = null;

  isConfirmOpen = false;
  itemToDelete: ServiceItem | null = null;
  deleting = false;

  toastMessage: string | null = null;

  // Data berasal dari ServiceItemStore (dipakai bersama Transaksi Servis).
  get serviceItems(): ServiceItem[] {
    return this.store.all;
  }

  get loading(): boolean {
    return this.store.loading;
  }

  get loadError(): string | null {
    return this.store.loadError;
  }

  reload(): void {
    this.store.load();
  }

  // Ringkasan dihitung dari data sebenarnya.
  get totalCount(): number {
    return this.serviceItems.length;
  }

  get activeCount(): number {
    return this.serviceItems.filter((item) => item.active).length;
  }

  get inactiveCount(): number {
    return this.serviceItems.filter((item) => !item.active).length;
  }

  statusLabel(item: ServiceItem): string {
    return item.active ? 'Aktif' : 'Nonaktif';
  }

  statusTone(item: ServiceItem): BadgeTone {
    return item.active ? 'success' : 'neutral';
  }

  get filteredItems(): ServiceItem[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.serviceItems.filter((item) => {
      const matchesSearch =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term);
      const matchesCategory = !this.categoryFilter || item.category === this.categoryFilter;
      const matchesStatus =
        this.statusFilter === 'Semua' ||
        (this.statusFilter === 'Aktif' ? item.active : !item.active);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredItems.length / this.pageSize));
  }

  get pagedItems(): ServiceItem[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredItems.slice(start, start + this.pageSize);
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

  openAddForm(): void {
    this.editingItem = null;
    this.isFormOpen = true;
  }

  openEditForm(item: ServiceItem): void {
    this.editingItem = item;
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.editingItem = null;
  }

  onFormSave(value: ServiceItemFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;

    const editing = this.editingItem;
    const request$ = editing
      ? this.store.update(editing.id, value)
      : this.store.add(value);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.toastMessage = editing
          ? 'Data jasa servis berhasil diperbarui.'
          : 'Jasa servis berhasil ditambahkan.';
        this.closeForm();
      },
      error: (err) => {
        // Form tetap terbuka supaya isian tidak hilang dan bisa diperbaiki.
        this.saving = false;
        this.toastMessage = `Gagal menyimpan: ${apiErrorMessage(err)}`;
      },
    });
  }

  openDetail(item: ServiceItem): void {
    this.selectedItem = item;
    this.isDetailOpen = true;
  }

  closeDetail(): void {
    this.isDetailOpen = false;
    this.selectedItem = null;
  }

  askDelete(item: ServiceItem): void {
    this.itemToDelete = item;
    this.isConfirmOpen = true;
  }

  cancelDelete(): void {
    this.isConfirmOpen = false;
    this.itemToDelete = null;
  }

  confirmDelete(): void {
    if (!this.itemToDelete || this.deleting) {
      return;
    }
    this.deleting = true;

    this.store.remove(this.itemToDelete.id).subscribe({
      next: () => {
        this.deleting = false;
        this.toastMessage = 'Jasa servis berhasil dihapus.';
        this.isConfirmOpen = false;
        this.itemToDelete = null;

        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
        }
      },
      error: (err) => {
        this.deleting = false;
        this.toastMessage = `Gagal menghapus: ${apiErrorMessage(err)}`;
        this.isConfirmOpen = false;
        this.itemToDelete = null;
      },
    });
  }
}