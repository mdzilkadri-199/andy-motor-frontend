import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { Customer, CustomerFormValue } from '../../features/customers/customer.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';

const CUSTOMERS_URL = `${API_BASE_URL}/customers`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

// Bentuk data pelanggan dari backend (snake_case).
interface CustomerApi {
  id: number;
  name: string;
  phone: string;
  address: string;
  email: string;
  vehicle_count?: number;
  created_at: string;
}

function toCustomer(api: CustomerApi): Customer {
  return {
    id: api.id,
    name: api.name,
    phone: api.phone,
    address: api.address ?? '',
    email: api.email ?? '',
    vehicleCount: api.vehicle_count ?? 0,
    registeredAt: formatDate(api.created_at, 'd MMM y', 'id'),
  };
}

// Sumber data pelanggan bersama (halaman Pelanggan, Kendaraan, dan modul lain).
// Data dimuat dari API saat store pertama kali dipakai, lalu dijaga sinkron
// lewat add/update/remove. Pembacaan (customers, getById) tetap sinkron.
@Injectable({
  providedIn: 'root',
})
export class CustomerStore {
  private http = inject(HttpClient);

  customers: Customer[] = [];
  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  getById(id: number): Customer | undefined {
    return this.customers.find((customer) => customer.id === id);
  }

  // Muat ulang semua pelanggan dari server (juga dipakai untuk "coba lagi").
  load(): void {
    this.loading = true;
    this.loadError = null;

    this.fetchAll().subscribe({
      next: (items) => {
        this.customers = items.map(toCustomer);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data pelanggan.');
        this.loading = false;
      },
    });
  }

  add(value: CustomerFormValue): Observable<Customer> {
    return this.http
      .post<ApiResponse<CustomerApi>>(CUSTOMERS_URL, { ...value, email: '' })
      .pipe(
        map((res) => toCustomer(res.data)),
        tap((customer) => {
          this.customers = [customer, ...this.customers];
        }),
      );
  }

  update(id: number, value: CustomerFormValue): Observable<Customer> {
    const existing = this.getById(id);

    return this.http
      .put<ApiResponse<CustomerApi>>(`${CUSTOMERS_URL}/${id}`, {
        ...value,
        // Form belum punya field email; kirim nilai lama supaya tidak terhapus.
        email: existing?.email ?? '',
      })
      .pipe(
        map((res) => ({
          ...toCustomer(res.data),
          vehicleCount: existing?.vehicleCount ?? 0,
        })),
        tap((customer) => {
          this.customers = this.customers.map((c) => (c.id === id ? customer : c));
        }),
      );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${CUSTOMERS_URL}/${id}`).pipe(
      tap(() => {
        this.customers = this.customers.filter((customer) => customer.id !== id);
      }),
      map(() => undefined),
    );
  }

  // Ambil semua halaman supaya pencarian dan paging di halaman Pelanggan tetap berjalan di client.
  private fetchAll(): Observable<CustomerApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<CustomerApi>>(CUSTOMERS_URL, {
        params: { page, limit: PAGE_LIMIT },
      });

    return fetchPage(1).pipe(
      switchMap((first) => {
        const totalPages = first.meta?.total_pages ?? 1;
        if (totalPages <= 1) {
          return of(first.data);
        }
        const rest = Array.from({ length: totalPages - 1 }, (_, i) => fetchPage(i + 2));
        return forkJoin(rest).pipe(map((pages) => [first.data, ...pages.map((p) => p.data)].flat()));
      }),
    );
  }
}