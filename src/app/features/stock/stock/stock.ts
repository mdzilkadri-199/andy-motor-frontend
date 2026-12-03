import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Modal } from '../../../shared/modal/modal';
import { Toast } from '../../../shared/toast/toast';
import { SparepartStore } from '../../../core/services/sparepart-store';
import { StockMovementStore } from '../../../core/services/stock-movement-store';
import { apiErrorMessage } from '../../../core/utils/api';
import {
  Sparepart,
  SparepartStockStatus,
  getStockStatus,
} from '../../spareparts/sparepart.model';
import { StockAdjustForm } from '../stock-adjust-form/stock-adjust-form';
import { StockReceiveForm } from '../stock-receive-form/stock-receive-form';
import {
  MOVEMENT_TYPES,
  MovementType,
  StockAdjustFormValue,
  StockMovement,
  StockReceiveFormValue,
} from '../stock-movement.model';

const PAGE_SIZE = 10;

type Tab = 'stok' | 'riwayat';
type StatusFilter = 'Semua' | SparepartStockStatus;
type TypeFilter = 'Semua' | MovementType;

@Component({
  selector: 'app-stock',
  imports: [DatePipe, FormsModule, PageHeader, Modal, Toast, StockReceiveForm, StockAdjustForm],
  templateUrl: './stock.html',
  styleUrl: './stock.css',
})
export class Stock {
  private spareparts = inject(SparepartStore);
  private movements = inject(StockMovementStore);

  tab: Tab = 'stok';

  readonly statusOptions: StatusFilter[] = ['Semua', 'Tersedia', 'Menipis', 'Habis'];
  readonly typeOptions: TypeFilter[] = ['Semua', ...MOVEMENT_TYPES];
  pageSize = PAGE_SIZE;

  // ---------- Stok saat ini ----------
  stockSearch = '';
  statusFilter: StatusFilter = 'Semua';
  stockPage = 1;

  // ---------- Riwayat ----------
  historySearch = '';
  typeFilter: TypeFilter = 'Semua';
  historyPage = 1;

  // ---------- Form ----------
  receivingId: number | null = null;
  adjustingId: number | null = null;
  formError = '';
  saving = false;

  toastMessage: string | null = null;

  constructor() {
    // Riwayat dicatat server dan bisa berubah dari modul lain; muat ulang saat halaman dibuka.
    this.movements.load();
  }

  setTab(tab: Tab): void {
    this.tab = tab;
  }

  get historyLoading(): boolean {
    return this.movements.loading;
  }

  get historyLoadError(): string | null {
    return this.movements.loadError;
  }

  reloadHistory(): void {
    this.movements.load();
  }

  // ---------- Ringkasan ----------
  get all(): Sparepart[] {
    return this.spareparts.all;
  }

  private countByStatus(status: SparepartStockStatus): number {
    return this.all.filter((item) => getStockStatus(item) === status).length;
  }

  get totalCount(): number {
    return this.all.length;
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

  statusOf(item: Sparepart): SparepartStockStatus {
    return getStockStatus(item);
  }

  statusClass(item: Sparepart): string {
    switch (getStockStatus(item)) {
      case 'Tersedia':
        return 'badge badge-success';
      case 'Menipis':
        return 'badge badge-warning';
      default:
        return 'badge badge-error';
    }
  }

  // ---------- Daftar stok ----------
  get filteredStock(): Sparepart[] {
    const term = this.stockSearch.trim().toLowerCase();
    return this.all.filter((item) => {
      const matchesSearch =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term);
      const matchesStatus =
        this.statusFilter === 'Semua' || getStockStatus(item) === this.statusFilter;
      return matchesSearch && matchesStatus;
    });
  }

  get stockTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredStock.length / this.pageSize));
  }

  get pagedStock(): Sparepart[] {
    const start = (this.stockPage - 1) * this.pageSize;
    return this.filteredStock.slice(start, start + this.pageSize);
  }

  get stockPageNumbers(): number[] {
    return Array.from({ length: this.stockTotalPages }, (_, i) => i + 1);
  }

  onStockFilterChange(): void {
    this.stockPage = 1;
  }

  goToStockPage(page: number): void {
    if (page < 1 || page > this.stockTotalPages) {
      return;
    }
    this.stockPage = page;
  }

  // ---------- Daftar riwayat ----------
  get filteredHistory(): StockMovement[] {
    const term = this.historySearch.trim().toLowerCase();
    return this.movements.all.filter((m) => {
      const matchesSearch =
        !term ||
        m.name.toLowerCase().includes(term) ||
        m.code.toLowerCase().includes(term) ||
        m.reference.toLowerCase().includes(term);
      const matchesType = this.typeFilter === 'Semua' || m.type === this.typeFilter;
      return matchesSearch && matchesType;
    });
  }

  get historyTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredHistory.length / this.pageSize));
  }

  get pagedHistory(): StockMovement[] {
    const start = (this.historyPage - 1) * this.pageSize;
    return this.filteredHistory.slice(start, start + this.pageSize);
  }

  get historyPageNumbers(): number[] {
    return Array.from({ length: this.historyTotalPages }, (_, i) => i + 1);
  }

  get historyCount(): number {
    return this.movements.all.length;
  }

  onHistoryFilterChange(): void {
    this.historyPage = 1;
  }

  goToHistoryPage(page: number): void {
    if (page < 1 || page > this.historyTotalPages) {
      return;
    }
    this.historyPage = page;
  }

  formatChange(change: number): string {
    return change > 0 ? `+${change}` : String(change);
  }

  // ---------- Stok masuk ----------
  get receivingSparepart(): Sparepart | null {
    return this.receivingId === null ? null : (this.spareparts.getById(this.receivingId) ?? null);
  }

  openReceive(item: Sparepart): void {
    this.formError = '';
    this.receivingId = item.id;
  }

  closeReceive(): void {
    this.receivingId = null;
    this.formError = '';
  }

  onReceiveSave(value: StockReceiveFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.formError = '';

    this.spareparts.receiveStock(value).subscribe({
      next: () => {
        // SparepartStore sudah memuat ulang stok; muat ulang riwayat juga.
        this.movements.load();
        const part = this.spareparts.getById(value.sparepartId);
        this.toastMessage = `Stok masuk berhasil disimpan untuk ${part?.name ?? 'sparepart'}.`;
        this.saving = false;
        this.closeReceive();
      },
      error: (err) => {
        this.formError = apiErrorMessage(err, 'Gagal menyimpan stok masuk.');
        this.saving = false;
      },
    });
  }

  // ---------- Penyesuaian ----------
  get adjustingSparepart(): Sparepart | null {
    return this.adjustingId === null ? null : (this.spareparts.getById(this.adjustingId) ?? null);
  }

  openAdjust(item: Sparepart): void {
    this.formError = '';
    this.adjustingId = item.id;
  }

  closeAdjust(): void {
    this.adjustingId = null;
    this.formError = '';
  }

  onAdjustSave(value: StockAdjustFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.formError = '';

    this.spareparts.adjustStock(value).subscribe({
      next: () => {
        this.movements.load();
        const part = this.spareparts.getById(value.sparepartId);
        this.toastMessage = `Penyesuaian stok berhasil disimpan untuk ${part?.name ?? 'sparepart'}.`;
        this.saving = false;
        this.closeAdjust();
      },
      error: (err) => {
        this.formError = apiErrorMessage(err, 'Gagal menyimpan penyesuaian stok.');
        this.saving = false;
      },
    });
  }
}