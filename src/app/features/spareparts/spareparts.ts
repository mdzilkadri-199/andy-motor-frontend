import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../shared/page-header/page-header';
import { Modal } from '../../shared/modal/modal';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Toast } from '../../shared/toast/toast';
import { BadgeTone, StatusBadge } from '../../shared/status-badge/status-badge';
import { RupiahPipe } from '../../shared/pipes/rupiah-pipe';
import { SparepartStore } from '../../core/services/sparepart-store';
import { apiErrorMessage } from '../../core/utils/api';
import { SparepartForm } from './sparepart-form/sparepart-form';
import {
  SPAREPART_CATEGORIES,
  Sparepart,
  SparepartCategory,
  SparepartFormValue,
  SparepartStockStatus,
  getStockStatus,
} from './sparepart.model';

const PAGE_SIZE = 10;

type StatusFilter = 'Semua' | SparepartStockStatus;

@Component({
  selector: 'app-spareparts',
  imports: [
    CommonModule,
    FormsModule,
    PageHeader,
    Modal,
    ConfirmDialog,
    Toast,
    StatusBadge,
    RupiahPipe,
    SparepartForm,
  ],
  templateUrl: './spareparts.html',
  styleUrl: './spareparts.css',
})
export class Spareparts {
  private store = inject(SparepartStore);

  categories = SPAREPART_CATEGORIES;
  statusOptions: StatusFilter[] = ['Semua', 'Tersedia', 'Menipis', 'Habis'];

  searchTerm = '';
  categoryFilter: SparepartCategory | '' = '';
  statusFilter: StatusFilter = 'Semua';

  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  editingSparepart: Sparepart | null = null;
  formError: string | null = null;
  isSaving = false;

  isDetailOpen = false;
  selectedSparepart: Sparepart | null = null;

  isConfirmOpen = false;
  sparepartToDelete: Sparepart | null = null;

  toastMessage: string | null = null;

  // Data berasal dari SparepartStore (dipakai bersama modul Penjualan dan Servis).
  get spareparts(): Sparepart[] {
    return this.store.all;
  }

  get isLoading(): boolean {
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
    return this.spareparts.length;
  }

  get availableCount(): number {
    return this.countByStatus('Tersedia');
  }

  get lowStockCount(): number {
    return this.countByStatus('Menipis');
  }

  get outOfStockCount(): number {
    return this.countByStatus('Habis');
  }

  private countByStatus(status: SparepartStockStatus): number {
    return this.spareparts.filter((item) => getStockStatus(item) === status).length;
  }

  statusOf(item: Sparepart): SparepartStockStatus {
    return getStockStatus(item);
  }

  statusTone(item: Sparepart): BadgeTone {
    switch (getStockStatus(item)) {
      case 'Tersedia':
        return 'success';
      case 'Menipis':
        return 'warning';
      default:
        return 'error';
    }
  }

  get filteredSpareparts(): Sparepart[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.spareparts.filter((item) => {
      const matchesSearch =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term);
      const matchesCategory = !this.categoryFilter || item.category === this.categoryFilter;
      const matchesStatus =
        this.statusFilter === 'Semua' || getStockStatus(item) === this.statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredSpareparts.length / this.pageSize));
  }

  get pagedSpareparts(): Sparepart[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredSpareparts.slice(start, start + this.pageSize);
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
    this.editingSparepart = null;
    this.formError = null;
    this.isFormOpen = true;
  }

  openEditForm(item: Sparepart): void {
    this.editingSparepart = item;
    this.formError = null;
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.editingSparepart = null;
    this.formError = null;
  }

  onFormSave(value: SparepartFormValue): void {
    if (this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.formError = null;

    const editing = this.editingSparepart;
    const request = editing ? this.store.update(editing.id, value) : this.store.add(value);

    request.subscribe({
      next: () => {
        this.toastMessage = editing
          ? 'Data sparepart berhasil diperbarui.'
          : 'Sparepart berhasil ditambahkan.';
        this.isSaving = false;
        this.closeForm();
      },
      error: (err) => {
        this.formError = apiErrorMessage(err, 'Gagal menyimpan sparepart.');
        this.isSaving = false;
      },
    });
  }

  openDetail(item: Sparepart): void {
    this.selectedSparepart = item;
    this.isDetailOpen = true;
  }

  closeDetail(): void {
    this.isDetailOpen = false;
    this.selectedSparepart = null;
  }

  askDelete(item: Sparepart): void {
    this.sparepartToDelete = item;
    this.isConfirmOpen = true;
  }

  cancelDelete(): void {
    this.isConfirmOpen = false;
    this.sparepartToDelete = null;
  }

  confirmDelete(): void {
    const target = this.sparepartToDelete;
    if (!target) {
      return;
    }
    this.store.remove(target.id).subscribe({
      next: () => {
        this.toastMessage = 'Sparepart berhasil dihapus.';
        this.isConfirmOpen = false;
        this.sparepartToDelete = null;
        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
        }
      },
      error: (err) => {
        this.toastMessage = apiErrorMessage(err, 'Gagal menghapus sparepart.');
        this.isConfirmOpen = false;
        this.sparepartToDelete = null;
      },
    });
  }
}