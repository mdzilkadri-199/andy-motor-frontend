import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import {
  ServiceCategory,
  ServiceItem,
  ServiceItemFormValue,
} from '../../features/service-items/service-item.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';

const SERVICE_ITEMS_URL = `${API_BASE_URL}/service-items`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

// Bentuk data jasa servis dari backend (snake_case).
interface ServiceItemApi {
  id: number;
  code: string;
  name: string;
  category: string;
  estimated_minutes: number;
  price: number;
  active: boolean;
}

function toServiceItem(api: ServiceItemApi): ServiceItem {
  return {
    id: api.id,
    code: api.code,
    name: api.name,
    category: api.category as ServiceCategory,
    estimatedMinutes: api.estimated_minutes,
    price: api.price,
    active: api.active,
  };
}

function toPayload(value: ServiceItemFormValue) {
  return {
    code: value.code,
    name: value.name,
    category: value.category,
    estimated_minutes: value.estimatedMinutes,
    price: value.price,
    active: value.active,
  };
}

// Sumber data jasa servis bersama (halaman Jasa Servis dan Transaksi Servis).
// Data dimuat dari API saat store pertama kali dipakai, lalu dijaga sinkron
// lewat add/update/remove. Pembacaan (all, activeItems, getById) tetap sinkron.
@Injectable({
  providedIn: 'root',
})
export class ServiceItemStore {
  private http = inject(HttpClient);

  private items: ServiceItem[] = [];

  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  get all(): ServiceItem[] {
    return this.items;
  }

  get activeItems(): ServiceItem[] {
    return this.items.filter((item) => item.active);
  }

  getById(id: number): ServiceItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  // Muat ulang semua jasa servis dari server (juga dipakai untuk "coba lagi").
  load(): void {
    this.loading = true;
    this.loadError = null;

    this.fetchAll().subscribe({
      next: (list) => {
        this.items = list.map(toServiceItem);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data jasa servis.');
        this.loading = false;
      },
    });
  }

  add(value: ServiceItemFormValue): Observable<ServiceItem> {
    return this.http
      .post<ApiResponse<ServiceItemApi>>(SERVICE_ITEMS_URL, toPayload(value))
      .pipe(
        map((res) => toServiceItem(res.data)),
        tap((item) => {
          this.items = [item, ...this.items];
        }),
      );
  }

  update(id: number, value: ServiceItemFormValue): Observable<ServiceItem> {
    return this.http
      .put<ApiResponse<ServiceItemApi>>(`${SERVICE_ITEMS_URL}/${id}`, toPayload(value))
      .pipe(
        map((res) => toServiceItem(res.data)),
        tap((item) => {
          this.items = this.items.map((s) => (s.id === id ? item : s));
        }),
      );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${SERVICE_ITEMS_URL}/${id}`).pipe(
      tap(() => {
        this.items = this.items.filter((item) => item.id !== id);
      }),
      map(() => undefined),
    );
  }

  // Ambil semua halaman supaya pencarian dan paging di halaman Jasa Servis tetap berjalan di client.
  private fetchAll(): Observable<ServiceItemApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<ServiceItemApi>>(SERVICE_ITEMS_URL, {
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