import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { MovementType, StockMovement } from '../../features/stock/stock-movement.model';
import { API_BASE_URL } from '../config/api';
import { PagedResponse, apiErrorMessage } from '../utils/api';
import { SparepartStore } from './sparepart-store';

const STOCK_URL = `${API_BASE_URL}/stock-movements`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

// Bentuk data pergerakan stok dari backend (snake_case).
interface StockMovementApi {
  id: number;
  sparepart_id: number;
  sparepart_code?: string | null;
  sparepart_name?: string | null;
  type: string; // 'in' | 'out' | 'adjustment'
  qty: number; // selalu positif; arah ditentukan type
  stock_before: number;
  stock_after: number;
  reference_type?: string | null; // 'sale', 'service_order', 'restock', 'adjustment'
  reference_id?: number | null;
  note?: string | null;
  created_at: string;
}

// ASUMSI: pembatalan memakai 'sale_cancel' dan 'service_order_cancel'
// (belum terlihat di data). Jika backend memakai nama lain, ubah di sini saja.
function toMovementType(api: StockMovementApi): MovementType {
  const ref = api.reference_type ?? '';

  if (api.type === 'adjustment' || ref === 'adjustment') {
    return 'Penyesuaian';
  }
  if (ref === 'sale') {
    return 'Penjualan';
  }
  if (ref === 'sale_cancel') {
    return 'Pembatalan Penjualan';
  }
  if (ref === 'service_order') {
    return 'Servis';
  }
  if (ref === 'service_order_cancel') {
    return 'Pembatalan Servis';
  }
  return api.type === 'out' ? 'Penjualan' : 'Stok Masuk';
}

function toChange(api: StockMovementApi): number {
  if (api.type === 'adjustment') {
    return api.stock_after - api.stock_before;
  }
  return api.type === 'out' ? -api.qty : api.qty;
}

const REFERENCE_LABELS: Record<string, string> = {
  sale: 'Penjualan',
  sale_cancel: 'Pembatalan penjualan',
  service_order: 'Servis',
  service_order_cancel: 'Pembatalan servis',
};

// Stok masuk dan penyesuaian cukup menampilkan catatannya; transaksi menampilkan nomornya.
function referenceText(api: StockMovementApi): string {
  const label = api.reference_type ? REFERENCE_LABELS[api.reference_type] : undefined;
  const ref = label ? `${label}${api.reference_id ? ` #${api.reference_id}` : ''}` : '';
  return [ref, api.note ?? ''].filter(Boolean).join(' — ');
}

// Riwayat pergerakan stok. Dicatat oleh server; frontend hanya membaca.
// Panggil load() setelah ada aksi yang mengubah stok supaya riwayat ikut segar.
@Injectable({
  providedIn: 'root',
})
export class StockMovementStore {
  private http = inject(HttpClient);
  private spareparts = inject(SparepartStore);

  private raw: StockMovementApi[] = [];

  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  // Terbaru di atas. Kode dan nama sparepart dari server; cadangan dari SparepartStore.
  get all(): StockMovement[] {
    return this.raw.map((api) => {
      const part = this.spareparts.getById(api.sparepart_id);
      return {
        id: api.id,
        date: api.created_at,
        sparepartId: api.sparepart_id,
        code: api.sparepart_code || part?.code || '-',
        name: api.sparepart_name || part?.name || `Sparepart #${api.sparepart_id}`,
        type: toMovementType(api),
        change: toChange(api),
        stockAfter: api.stock_after,
        reference: referenceText(api),
      };
    });
  }

  load(): void {
    this.loading = true;
    this.loadError = null;

    this.fetchAll().subscribe({
      next: (list) => {
        this.raw = [...list].sort(
          (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
        );
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat riwayat stok.');
        this.loading = false;
      },
    });
  }

  private fetchAll(): Observable<StockMovementApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<StockMovementApi>>(STOCK_URL, {
        params: { page, limit: PAGE_LIMIT },
      });

    return fetchPage(1).pipe(
      switchMap((first) => {
        const totalPages = first.meta?.total_pages ?? 1;
        if (totalPages <= 1) {
          return of(first.data);
        }
        const rest = Array.from({ length: totalPages - 1 }, (_, i) => fetchPage(i + 2));
        return forkJoin(rest).pipe(
          map((pages) => [first.data, ...pages.map((p) => p.data)].flat()),
        );
      }),
    );
  }
}