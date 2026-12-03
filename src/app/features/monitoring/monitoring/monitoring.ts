import { Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Toast } from '../../../shared/toast/toast';
import { ServiceOrderStore } from '../../../core/services/service-order-store';
import { ServiceOrder } from '../../service-orders/service-order.model';
import { apiErrorMessage } from '../../../core/utils/api';

type BoardStatus = 'Menunggu' | 'Dikerjakan' | 'Selesai';

interface Column {
  status: BoardStatus;
  title: string;
}

// Kolom Selesai dibatasi supaya papan tidak memanjang; sisanya ada di menu Servis.
const COMPLETED_LIMIT = 10;
const REFRESH_MS = 60_000;

@Component({
  selector: 'app-monitoring',
  imports: [FormsModule, PageHeader, Toast],
  templateUrl: './monitoring.html',
  styleUrl: './monitoring.css',
})
export class Monitoring implements OnDestroy {
  private store = inject(ServiceOrderStore);
  private busyIds = new Set<number>();

  readonly columns: Column[] = [
    { status: 'Menunggu', title: 'Menunggu' },
    { status: 'Dikerjakan', title: 'Dikerjakan' },
    { status: 'Selesai', title: 'Selesai' },
  ];

  readonly completedLimit = COMPLETED_LIMIT;

  searchTerm = '';
  errorMessage = '';
  toastMessage: string | null = null;

  // Dipakai untuk teks "dibuat X lalu"; diperbarui tiap menit.
  private now = Date.now();
  private timer: ReturnType<typeof setInterval> = setInterval(() => {
    this.now = Date.now();
  }, REFRESH_MS);

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  // ---------- State Muat Data ----------
  get loading(): boolean {
    return this.store.loading;
  }

  get loadError(): string | null {
    return this.store.loadError;
  }

  reload(): void {
    this.store.load();
  }

  // ---------- Ringkasan dan kartu ----------
  // Jumlah semua servis per status (tanpa pencarian).
  countAll(status: BoardStatus): number {
    return this.store.all.filter((o) => o.status === status).length;
  }

  // Servis yang cocok dengan pencarian. Antrean (Menunggu, Dikerjakan) dari
  // yang terlama; Selesai dari yang terbaru.
  matches(status: BoardStatus): ServiceOrder[] {
    const term = this.searchTerm.trim().toLowerCase();
    const list = this.store.all.filter((o) => {
      if (o.status !== status) {
        return false;
      }
      return (
        !term ||
        o.orderNumber.toLowerCase().includes(term) ||
        o.plateNumber.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.mechanic.toLowerCase().includes(term)
      );
    });
    return status === 'Selesai' ? list : [...list].reverse();
  }

  cardsFor(status: BoardStatus): ServiceOrder[] {
    const list = this.matches(status);
    return status === 'Selesai' ? list.slice(0, COMPLETED_LIMIT) : list;
  }

  get completedExtra(): number {
    return Math.max(0, this.matches('Selesai').length - COMPLETED_LIMIT);
  }

  jobSummary(order: ServiceOrder): string {
    const names = order.jobs.map((job) => job.name);
    if (names.length <= 3) {
      return names.join(', ');
    }
    return `${names.slice(0, 3).join(', ')} +${names.length - 3} lainnya`;
  }

  elapsed(iso: string): string {
    const minutes = Math.max(0, Math.floor((this.now - new Date(iso).getTime()) / 60_000));
    if (minutes < 1) {
      return 'baru saja';
    }
    if (minutes < 60) {
      return `${minutes} menit lalu`;
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `${hours} jam lalu`;
    }
    return `${Math.floor(hours / 24)} hari lalu`;
  }

  // ---------- Aksi ----------
  actionLabel(order: ServiceOrder): string {
    return order.status === 'Menunggu' ? 'Mulai Kerjakan' : 'Selesaikan';
  }

  advance(order: ServiceOrder): void {
    this.errorMessage = '';
    if (order.status !== 'Menunggu' && order.status !== 'Dikerjakan') {
      return;
    }
    if (this.busyIds.has(order.id)) {
      return;
    }
    const next = order.status === 'Menunggu' ? 'Dikerjakan' : 'Selesai';
    this.busyIds.add(order.id);
    this.store.changeStatus(order, next).subscribe({
      next: () => {
        this.busyIds.delete(order.id);
        this.toastMessage = `Servis ${order.orderNumber} (${order.plateNumber}) menjadi ${next}.`;
      },
      error: (err) => {
        this.busyIds.delete(order.id);
        this.errorMessage = apiErrorMessage(err, 'Gagal mengubah status servis.');
      },
    });
  }
}