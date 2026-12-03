import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { Vehicle, VehicleFormValue } from '../../features/vehicles/vehicle.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';

const VEHICLES_URL = `${API_BASE_URL}/vehicles`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

// Bentuk data kendaraan dari backend (snake_case). Objek "customer" yang ikut dikirim diabaikan.
interface VehicleApi {
  id: number;
  customer_id: number;
  plate_number: string;
  brand: string;
  type: string;
  year: number;
  color: string;
  mileage: number;
}

function toVehicle(api: VehicleApi): Vehicle {
  return {
    id: api.id,
    customerId: api.customer_id,
    plateNumber: api.plate_number,
    brand: api.brand,
    type: api.type,
    year: api.year,
    mileage: api.mileage,
    color: api.color ?? '',
  };
}

function toPayload(value: VehicleFormValue, color: string) {
  return {
    customer_id: value.customerId,
    plate_number: value.plateNumber,
    brand: value.brand,
    type: value.type,
    year: value.year,
    mileage: value.mileage,
    color,
  };
}

// Sumber data kendaraan bersama (halaman Kendaraan dan Transaksi Servis).
// Data dimuat dari API saat store pertama kali dipakai, lalu dijaga sinkron
// lewat add/update/remove. Pembacaan (all, getById, getByCustomer) tetap sinkron.
@Injectable({
  providedIn: 'root',
})
export class VehicleStore {
  private http = inject(HttpClient);

  private items: Vehicle[] = [];

  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  get all(): Vehicle[] {
    return this.items;
  }

  getById(id: number): Vehicle | undefined {
    return this.items.find((vehicle) => vehicle.id === id);
  }

  getByCustomer(customerId: number): Vehicle[] {
    return this.items.filter((vehicle) => vehicle.customerId === customerId);
  }

  // Muat ulang semua kendaraan dari server (juga dipakai untuk "coba lagi").
  load(): void {
    this.loading = true;
    this.loadError = null;

    this.fetchAll().subscribe({
      next: (items) => {
        this.items = items.map(toVehicle);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apperrorFallback(err);
        this.loading = false;
      },
    });
  }

  add(value: VehicleFormValue): Observable<Vehicle> {
    return this.http.post<ApiResponse<VehicleApi>>(VEHICLES_URL, toPayload(value, '')).pipe(
      map((res) => toVehicle(res.data)),
      tap((vehicle) => {
        this.items = [vehicle, ...this.items];
      }),
    );
  }

  update(id: number, value: VehicleFormValue): Observable<Vehicle> {
    const existing = this.getById(id);

    // Form belum punya field warna; kirim nilai lama supaya tidak terhapus.
    return this.http
      .put<ApiResponse<VehicleApi>>(`${VEHICLES_URL}/${id}`, toPayload(value, existing?.color ?? ''))
      .pipe(
        map((res) => toVehicle(res.data)),
        tap((vehicle) => {
          this.items = this.items.map((v) => (v.id === id ? vehicle : v));
        }),
      );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${VEHICLES_URL}/${id}`).pipe(
      tap(() => {
        this.items = this.items.filter((vehicle) => vehicle.id !== id);
      }),
      map(() => undefined),
    );
  }

  // Ambil semua halaman supaya pencarian dan paging di halaman Kendaraan tetap berjalan di client.
  private fetchAll(): Observable<VehicleApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<VehicleApi>>(VEHICLES_URL, {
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

function apperrorFallback(err: unknown): string {
  return apiErrorMessage(err, 'Gagal memuat data kendaraan.');
}