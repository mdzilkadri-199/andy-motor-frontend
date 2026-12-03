import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import {
  Sparepart,
  SparepartCategory,
  SparepartFormValue,
} from '../../features/spareparts/sparepart.model';
import {
  StockAdjustFormValue,
  StockReceiveFormValue,
} from '../../features/stock/stock-movement.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';

const SPAREPARTS_URL = `${API_BASE_URL}/spareparts`;
const STOCK_URL = `${API_BASE_URL}/stock-movements`;
const PAGE_LIMIT = 100;

// Bentuk data sparepart dari backend (snake_case).
interface SparepartApi {
  id: number;
  code: string;
  name: string;
  category?: string;
  unit?: string;
  purchase_price: number;
  selling_price: number;
  stock: number;
  min_stock: number;
}

function toSparepart(api: SparepartApi): Sparepart {
  return {
    id: api.id,
    code: api.code,
    name: api.name,
    // Backend belum menyimpan kategori; yang kosong jatuh ke 'Aksesoris'.
    category: (api.category || 'Aksesoris') as SparepartCategory,
    purchasePrice: api.purchase_price,
    sellingPrice: api.selling_price,
    stock: api.stock,
    minimumStock: api.min_stock,
  };
}

function toPayload(value: SparepartFormValue) {
  return {
    code: value.code,
    name: value.name,
    category: value.category,
    unit: 'pcs',
    purchase_price: value.purchasePrice,
    selling_price: value.sellingPrice,
    stock: value.stock,
    min_stock: value.minimumStock,
  };
}

// Sumber data sparepart bersama (Sparepart, Penjualan, Servis, Stok).
// Stok sepenuhnya dikelola server; frontend hanya memanggil API lalu memuat ulang.
@Injectable({ providedIn: 'root' })
export class SparepartStore {
  private http = inject(HttpClient);

  private items: Sparepart[] = [];
  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  get all(): Sparepart[] {
    return this.items;
  }

  getById(id: number): Sparepart | undefined {
    return this.items.find((item) => item.id === id);
  }

  load(): void {
    this.loading = true;
    this.loadError = null;
    this.fetchAll().subscribe({
      next: (list) => {
        this.items = list.map(toSparepart);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data sparepart.');
        this.loading = false;
      },
    });
  }

  add(value: SparepartFormValue): Observable<Sparepart> {
    return this.http.post<ApiResponse<SparepartApi>>(SPAREPARTS_URL, toPayload(value)).pipe(
      map((res) => toSparepart(res.data)),
      tap((item) => {
        this.items = [item, ...this.items];
      }),
    );
  }

  // Stok tidak diubah lewat edit biasa: kirim stok yang sudah ada.
  update(id: number, value: SparepartFormValue): Observable<Sparepart> {
    const existing = this.getById(id);
    const payload = toPayload({ ...value, stock: existing?.stock ?? value.stock });
    return this.http.put<ApiResponse<SparepartApi>>(`${SPAREPARTS_URL}/${id}`, payload).pipe(
      map((res) => toSparepart(res.data)),
      tap((item) => {
        this.items = this.items.map((s) => (s.id === id ? item : s));
      }),
    );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${SPAREPARTS_URL}/${id}`).pipe(
      tap(() => {
        this.items = this.items.filter((s) => s.id !== id);
      }),
      map(() => undefined),
    );
  }

  // Stok masuk (restock) -> POST /stock-movements/in. Hanya admin.
  receiveStock(value: StockReceiveFormValue): Observable<void> {
    return this.http
      .post<ApiResponse<unknown>>(`${STOCK_URL}/in`, {
        sparepart_id: value.sparepartId,
        qty: value.quantity,
        note: value.note.trim(),
      })
      .pipe(
        tap(() => this.load()),
        map(() => undefined),
      );
  }

  // Koreksi stok ke jumlah sebenarnya -> POST /stock-movements/adjust. Hanya admin.
  adjustStock(value: StockAdjustFormValue): Observable<void> {
    return this.http
      .post<ApiResponse<unknown>>(`${STOCK_URL}/adjust`, {
        sparepart_id: value.sparepartId,
        new_stock: value.actualStock,
        note: value.reason.trim(),
      })
      .pipe(
        tap(() => this.load()),
        map(() => undefined),
      );
  }

  private fetchAll(): Observable<SparepartApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<SparepartApi>>(SPAREPARTS_URL, {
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