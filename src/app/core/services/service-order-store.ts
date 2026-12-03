import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import {
  ServiceOrder,
  ServiceOrderFormValue,
  ServiceOrderJob,
  ServiceOrderPart,
  ServiceOrderStatus,
} from '../../features/service-orders/service-order.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';
import { Auth } from './auth';
import { CustomerStore } from './customer-store';
import { ServiceItemStore } from './service-item-store';
import { SparepartStore } from './sparepart-store';
import { VehicleStore } from './vehicle-store';

const ORDERS_URL = `${API_BASE_URL}/service-orders`;
const PAGE_LIMIT = 100;

const STATUS_FROM_API: Record<string, ServiceOrderStatus> = {
  pending: 'Menunggu',
  in_progress: 'Dikerjakan',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

const STATUS_TO_API: Record<ServiceOrderStatus, string> = {
  Menunggu: 'pending',
  Dikerjakan: 'in_progress',
  Selesai: 'completed',
  Dibatalkan: 'cancelled',
};

interface ServiceOrderItemApi {
  item_type: 'service' | 'sparepart';
  service_item_id: number | null;
  sparepart_id: number | null;
  name: string;
  qty: number;
  unit_price: number;
  subtotal: number;
}

interface ServiceOrderApi {
  id: number;
  order_no: string;
  customer_id: number;
  // Backend mengirim relasi customer dan vehicle; mechanic belum (hanya mechanic_id).
  customer?: { name?: string } | null;
  vehicle_id: number;
  vehicle?: { plate_number?: string; brand?: string; type?: string } | null;
  mechanic_id: number | null;
  mechanic?: { name?: string } | null;
  complaint: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  paid_amount: number;
  // Tidak ikut di daftar (GET /service-orders), hanya di detail dan respons aksi.
  items?: ServiceOrderItemApi[];
  created_at: string;
}

// Transaksi servis. Nomor order, harga, total, dan stok sparepart diurus server.
@Injectable({ providedIn: 'root' })
export class ServiceOrderStore {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private customers = inject(CustomerStore);
  private vehicles = inject(VehicleStore);
  private serviceItems = inject(ServiceItemStore);
  private spareparts = inject(SparepartStore);

  private items: ServiceOrder[] = [];

  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  get all(): ServiceOrder[] {
    return this.items;
  }

  getById(id: number): ServiceOrder | undefined {
    return this.items.find((order) => order.id === id);
  }

  // ---------- Pengguna yang login ----------
  get currentUserId(): number | null {
    return this.auth.getUser()?.id ?? null;
  }

  get role(): string | null {
    return this.auth.getUser()?.role ?? null;
  }

  get isAdmin(): boolean {
    return this.role === 'admin';
  }

  get canCreate(): boolean {
    return this.role === 'admin' || this.role === 'kasir';
  }

  // ---------- Muat data ----------
  load(): void {
    this.loading = true;
    this.loadError = null;
    this.fetchAllPages().subscribe({
      next: (list) => {
        this.items = list
          .map((api) => this.toOrder(api))
          .sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data servis.');
        this.loading = false;
      },
    });
  }

  // Detail satu order (dengan item) lalu simpan di daftar.
  loadDetail(id: number): Observable<ServiceOrder> {
    return this.http.get<ApiResponse<ServiceOrderApi>>(`${ORDERS_URL}/${id}`).pipe(
      map((res) => this.toOrder(res.data, this.getById(id))),
      tap((detail) => this.replaceInList(detail)),
    );
  }

  // ---------- Aksi ----------
  // POST /service-orders (admin, kasir). Stok belum berubah di tahap ini;
  // server baru memotong stok sparepart saat servis selesai.
  create(value: ServiceOrderFormValue): Observable<ServiceOrder> {
    const body = {
      customer_id: value.customerId,
      vehicle_id: value.vehicleId,
      complaint: value.complaint,
      discount: 0,
      items: [
        ...value.serviceItemIds.map((id) => ({ type: 'service', item_id: id, qty: 1 })),
        ...value.parts.map((l) => ({
          type: 'sparepart',
          item_id: l.sparepartId,
          qty: l.quantity,
        })),
      ],
    };

    return this.http.post<ApiResponse<ServiceOrderApi>>(ORDERS_URL, body).pipe(
      map((res) => this.toOrder(res.data)),
      tap((order) => {
        this.items = [order, ...this.items.filter((o) => o.id !== order.id)];
      }),
    );
  }

  // PATCH /service-orders/:id/status. Pembatalan hanya admin (dicek server juga).
  // Server memotong stok sparepart saat status menjadi Selesai, jadi sparepart
  // dimuat ulang pada saat itu.
  changeStatus(order: ServiceOrder, next: ServiceOrderStatus): Observable<ServiceOrder> {
    const body: { status: string; mechanic_id?: number } = { status: STATUS_TO_API[next] };

    // Mekanik yang memulai pekerjaan otomatis menjadi mekanik order ini.
    if (next === 'Dikerjakan' && this.role === 'mekanik' && this.currentUserId) {
      body.mechanic_id = this.currentUserId;
    }

    return this.http
      .patch<ApiResponse<ServiceOrderApi>>(`${ORDERS_URL}/${order.id}/status`, body)
      .pipe(
        map((res) => this.toOrder(res.data, order)),
        tap((updated) => {
          this.replaceInList(updated);
          if (next === 'Selesai') {
            this.spareparts.load();
          }
        }),
      );
  }

  // ---------- Pemetaan ----------
  private replaceInList(order: ServiceOrder): void {
    this.items = this.items.map((o) => (o.id === order.id ? order : o));
  }

  // `previous` dipakai kalau respons server tidak menyertakan item/relasi.
  private toOrder(api: ServiceOrderApi, previous?: ServiceOrder): ServiceOrder {
    const customer = this.customers.getById(api.customer_id);
    const vehicle = this.vehicles.getById(api.vehicle_id);

    let jobs: ServiceOrderJob[] = previous?.jobs ?? [];
    let parts: ServiceOrderPart[] = previous?.parts ?? [];
    if (api.items) {
      jobs = api.items
        .filter((i) => i.item_type === 'service')
        .map((i) => ({
          serviceItemId: i.service_item_id ?? 0,
          code: this.serviceItems.getById(i.service_item_id ?? 0)?.code ?? '-',
          name: i.name,
          price: i.unit_price,
        }));
      parts = api.items
        .filter((i) => i.item_type === 'sparepart')
        .map((i) => ({
          sparepartId: i.sparepart_id ?? 0,
          code: this.spareparts.getById(i.sparepart_id ?? 0)?.code ?? '-',
          name: i.name,
          unitPrice: i.unit_price,
          quantity: i.qty,
          subtotal: i.subtotal,
        }));
    }

    const serviceTotal = api.items
      ? api.items.filter((i) => i.item_type === 'service').reduce((s, i) => s + i.subtotal, 0)
      : (previous?.serviceTotal ?? 0);
    const partsTotal = api.items
      ? api.items.filter((i) => i.item_type === 'sparepart').reduce((s, i) => s + i.subtotal, 0)
      : (previous?.partsTotal ?? 0);

    const mechanicName =
      api.mechanic?.name ??
      (api.mechanic_id
        ? api.mechanic_id === this.currentUserId
          ? (this.auth.getUser()?.name ?? `Mekanik #${api.mechanic_id}`)
          : previous?.mechanic && previous.mechanic !== '-'
            ? previous.mechanic
            : `Mekanik #${api.mechanic_id}`
        : '-');

    return {
      id: api.id,
      orderNumber: api.order_no,
      date: api.created_at,
      customerId: api.customer_id,
      customerName: customer?.name ?? api.customer?.name ?? previous?.customerName ?? '-',
      vehicleId: api.vehicle_id,
      plateNumber:
        vehicle?.plateNumber ?? api.vehicle?.plate_number ?? previous?.plateNumber ?? '-',
      vehicleLabel: vehicle
        ? `${vehicle.brand} ${vehicle.type}`
        : api.vehicle
          ? `${api.vehicle.brand ?? ''} ${api.vehicle.type ?? ''}`.trim()
          : (previous?.vehicleLabel ?? ''),
      complaint: api.complaint,
      mechanicId: api.mechanic_id,
      mechanic: mechanicName,
      jobs,
      parts,
      serviceTotal,
      partsTotal,
      discount: api.discount ?? 0,
      total: api.total,
      paidAmount: api.paid_amount ?? 0,
      status: STATUS_FROM_API[api.status] ?? 'Menunggu',
    };
  }

  private fetchAllPages(): Observable<ServiceOrderApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<ServiceOrderApi>>(ORDERS_URL, {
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