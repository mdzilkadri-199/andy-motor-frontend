import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import {
  Bill,
  Payment,
  PaymentFormValue,
  PaymentStatus,
} from '../../features/payments/payment.model';
import { ServiceOrder } from '../../features/service-orders/service-order.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';
import { Auth } from './auth';
import { ServiceOrderStore } from './service-order-store';

const PAYMENTS_URL = `${API_BASE_URL}/payments`;
const PAGE_LIMIT = 100;

const METHOD_TO_API: Record<string, string> = {
  Tunai: 'cash',
  Transfer: 'transfer',
  QRIS: 'qris',
  Debit: 'debit',
};

const METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
  debit: 'Debit',
};

interface PaymentApi {
  id: number;
  payable_id: number;
  payment_no?: string;
  method: string;
  amount: number;
  note?: string;
  status: string;
  created_at?: string;
}

// Pembayaran transaksi servis. Total dibayar dan status bayar dihitung server
// (paid_amount / payment_status di order); store ini hanya menyimpan riwayat.
// Store ini membaca ServiceOrderStore (satu arah), bukan sebaliknya.
@Injectable({ providedIn: 'root' })
export class PaymentStore {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private orders = inject(ServiceOrderStore);

  private items: Payment[] = [];
  private paymentsLoading = false;
  private paymentsError: string | null = null;

  constructor() {
    this.load();
  }

  get loading(): boolean {
    return this.paymentsLoading || this.orders.loading;
  }

  get loadError(): string | null {
    return this.orders.loadError ?? this.paymentsError;
  }

  get all(): Payment[] {
    return this.items;
  }

  // Mekanik tidak punya akses /payments, jadi riwayat tidak dimuat untuk role itu.
  load(): void {
    const role = this.auth.getUser()?.role;
    if (role !== 'admin' && role !== 'kasir') {
      return;
    }
    this.paymentsLoading = true;
    this.paymentsError = null;
    this.fetchAllPages({ type: 'service_order', status: 'active' }).subscribe({
      next: (list) => {
        this.items = list.map((p) => this.toPayment(p)).sort((a, b) => b.id - a.id);
        this.paymentsLoading = false;
      },
      error: (err) => {
        this.paymentsError = apiErrorMessage(err, 'Gagal memuat data pembayaran.');
        this.paymentsLoading = false;
      },
    });
  }

  reload(): void {
    this.orders.load();
    this.load();
  }

  getOrder(orderId: number): ServiceOrder | undefined {
    return this.orders.getById(orderId);
  }

  // Terbaru di atas.
  getByOrder(orderId: number): Payment[] {
    return this.items.filter((payment) => payment.serviceOrderId === orderId);
  }

  hasPayment(orderId: number): boolean {
    return this.paidAmount(orderId) > 0 || this.items.some((p) => p.serviceOrderId === orderId);
  }

  // Sumber kebenaran: paid_amount dari server.
  paidAmount(orderId: number): number {
    return this.orders.getById(orderId)?.paidAmount ?? 0;
  }

  remaining(order: ServiceOrder): number {
    return Math.max(0, order.total - this.paidAmount(order.id));
  }

  statusOf(order: ServiceOrder): PaymentStatus {
    const paid = this.paidAmount(order.id);
    if (order.total > 0 && paid >= order.total) {
      return 'Lunas';
    }
    return paid === 0 ? 'Belum Dibayar' : 'Sebagian';
  }

  // Servis yang dibatalkan tidak punya tagihan.
  get bills(): Bill[] {
    return this.orders.all
      .filter((order) => order.status !== 'Dibatalkan')
      .map((order) => ({
        order,
        paid: this.paidAmount(order.id),
        remaining: this.remaining(order),
        status: this.statusOf(order),
      }));
  }

  // POST /payments (admin, kasir). Setelah berhasil, order dimuat ulang dari
  // server supaya paid_amount dan status bayar akurat.
  pay(value: PaymentFormValue): Observable<Payment> {
    const body = {
      type: 'service_order',
      ref_id: value.serviceOrderId,
      method: METHOD_TO_API[value.method] ?? 'transfer',
      amount: value.amount,
      note: value.note.trim().slice(0, 255),
    };

    return this.http.post<ApiResponse<PaymentApi>>(PAYMENTS_URL, body).pipe(
      map((res) => res.data),
      switchMap((api) =>
        this.orders.loadDetail(value.serviceOrderId).pipe(
          catchError(() => of(null)), // pembayaran sudah tercatat; jangan dianggap gagal
          map(() => api),
        ),
      ),
      map((api) => this.toPayment(api)),
      tap((payment) => {
        this.items = [payment, ...this.items.filter((p) => p.id !== payment.id)];
      }),
    );
  }

  private toPayment(api: PaymentApi): Payment {
    const order = this.orders.getById(api.payable_id);
    return {
      id: api.id,
      receiptNumber: api.payment_no || `PAY-${api.id}`,
      date: api.created_at ?? new Date().toISOString(),
      serviceOrderId: api.payable_id,
      orderNumber: order?.orderNumber ?? `#${api.payable_id}`,
      customerName: order?.customerName ?? '-',
      amount: api.amount,
      method: METHOD_LABELS[api.method] ?? api.method,
      note: api.note ?? '',
    };
  }

  private fetchAllPages(extra: Record<string, string>): Observable<PaymentApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<PaymentApi>>(PAYMENTS_URL, {
        params: { ...extra, page, limit: PAGE_LIMIT },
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