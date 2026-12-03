import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';
import {
  CartLine,
  CheckoutOutcome,
  PaymentMethod,
  Sale,
  SaleItem,
  SalePaymentStatus,
} from '../../features/sales/sale.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';
import { SparepartStore } from './sparepart-store';

const SALES_URL = `${API_BASE_URL}/sales`;
const PAYMENTS_URL = `${API_BASE_URL}/payments`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

interface SaleItemApi {
  sparepart_id: number;
  name: string;
  qty: number;
  unit_price: number;
  subtotal: number;
}

interface SaleApi {
  id: number;
  invoice_no: string;
  total: number;
  paid_amount: number;
  payment_status: string;
  status: string;
  items?: SaleItemApi[];
  created_at: string;
}

interface PaymentApi {
  id: number;
  payable_id: number;
  method: string;
  amount: number;
  cash_received?: number | null;
  change_amount: number;
  status: string;
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
  debit: 'Debit',
};

function toPaymentStatus(value: string): SalePaymentStatus {
  return value === 'paid' || value === 'partial' ? value : 'unpaid';
}

// Pembayaran terbaru (id terbesar) dianggap pembayaran yang ditampilkan.
function latestPayment(payments: PaymentApi[]): PaymentApi | undefined {
  return payments.reduce<PaymentApi | undefined>(
    (latest, p) => (!latest || p.id > latest.id ? p : latest),
    undefined,
  );
}

// Penjualan sparepart. Stok dikurangi dan nomor nota dibuat oleh server.
// Daftar dimuat dari API saat store pertama kali dipakai; detail (dengan item)
// dimuat saat dibutuhkan lewat loadDetail().
@Injectable({ providedIn: 'root' })
export class SaleStore {
  private http = inject(HttpClient);
  private spareparts = inject(SparepartStore);

  private items: Sale[] = [];

  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  get all(): Sale[] {
    return this.items;
  }

  load(): void {
    this.loading = true;
    this.loadError = null;

    forkJoin({
      sales: this.fetchAllPages<SaleApi>(SALES_URL),
      // Role tanpa akses pembayaran (mis. mekanik) tetap bisa melihat daftar penjualan.
      payments: this.fetchAllPages<PaymentApi>(PAYMENTS_URL, {
        type: 'sale',
        status: 'active',
      }).pipe(catchError(() => of([] as PaymentApi[]))),
    }).subscribe({
      next: ({ sales, payments }) => {
        const byPayable = new Map<number, PaymentApi[]>();
        for (const p of payments) {
          byPayable.set(p.payable_id, [...(byPayable.get(p.payable_id) ?? []), p]);
        }
        this.items = sales
          .map((s) => this.toSale(s, latestPayment(byPayable.get(s.id) ?? [])))
          .sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data penjualan.');
        this.loading = false;
      },
    });
  }

  // Memuat detail satu penjualan (dengan item dan pembayaran) lalu menyimpannya di daftar.
  loadDetail(id: number): Observable<Sale> {
    return forkJoin({
      sale: this.http.get<ApiResponse<SaleApi>>(`${SALES_URL}/${id}`),
      payments: this.http
        .get<PagedResponse<PaymentApi>>(PAYMENTS_URL, {
          params: { type: 'sale', ref_id: id, status: 'active', page: 1, limit: PAGE_LIMIT },
        })
        .pipe(catchError(() => of(null))),
    }).pipe(
      map(({ sale, payments }) =>
        this.toSale(sale.data, latestPayment(payments?.data ?? [])),
      ),
      tap((detail) => {
        this.items = this.items.map((s) => (s.id === detail.id ? detail : s));
      }),
    );
  }

  // POST /sales (server mengurangi stok), lalu POST /payments untuk melunasi.
  // Jika pembayaran gagal, penjualan tetap tercatat di server; hasilnya membawa paymentError.
  checkout(
    lines: CartLine[],
    paymentMethod: PaymentMethod,
    amountPaid: number,
  ): Observable<CheckoutOutcome> {
    // Cadangan item jika respons server tidak menyertakan item.
    const fallbackItems: SaleItemApi[] = lines.flatMap((line) => {
      const part = this.spareparts.getById(line.sparepartId);
      return part
        ? [
            {
              sparepart_id: part.id,
              name: part.name,
              qty: line.quantity,
              unit_price: part.sellingPrice,
              subtotal: part.sellingPrice * line.quantity,
            },
          ]
        : [];
    });

    const body = {
      items: lines.map((line) => ({ sparepart_id: line.sparepartId, qty: line.quantity })),
    };

    return this.http.post<ApiResponse<SaleApi>>(SALES_URL, body).pipe(
      switchMap((res) => {
        const created: SaleApi = {
          ...res.data,
          items: res.data.items?.length ? res.data.items : fallbackItems,
        };

        // Stok sudah berubah di server walaupun pembayaran nanti gagal.
        this.spareparts.load();

        const payload = {
          type: 'sale',
          ref_id: created.id,
          method: paymentMethod === 'Tunai' ? 'cash' : 'transfer',
          amount: created.total,
          ...(paymentMethod === 'Tunai' ? { cash_received: amountPaid } : {}),
        };

        return this.http.post<ApiResponse<PaymentApi>>(PAYMENTS_URL, payload).pipe(
          map((paymentRes): CheckoutOutcome => {
            const payment = paymentRes.data;
            const settled: SaleApi = {
              ...created,
              paid_amount: payment.amount,
              payment_status: payment.amount >= created.total ? 'paid' : 'partial',
            };
            return { sale: this.addToList(this.toSale(settled, payment)) };
          }),
          catchError((err) =>
            of<CheckoutOutcome>({
              sale: this.addToList(this.toSale(created)),
              paymentError: apiErrorMessage(err, 'Pembayaran gagal dicatat.'),
            }),
          ),
        );
      }),
    );
  }

  // Hanya admin (dicek server). Jika ada pembayaran aktif, di-void lebih dulu
  // (backend menolak pembatalan selama pembayaran aktif), lalu penjualan dibatalkan
  // dan stok dikembalikan server. Jika pembatalan gagal setelah void, data dimuat
  // ulang supaya tampilan mencerminkan pembayaran yang sudah di-void.
  cancel(sale: Sale, reason: string): Observable<Sale> {
    const voidStep: Observable<unknown> =
      sale.paymentId !== null
        ? this.http.post(`${PAYMENTS_URL}/${sale.paymentId}/void`, { reason })
        : of(null);
    const voided = sale.paymentId !== null;

    return voidStep.pipe(
      switchMap(() =>
        this.http.post<ApiResponse<unknown>>(`${SALES_URL}/${sale.id}/cancel`, {}).pipe(
          catchError((err) => {
            if (!voided) {
              return throwError(() => err);
            }
            return this.loadDetail(sale.id).pipe(
              catchError(() => of(null)),
              switchMap(() => throwError(() => err)),
            );
          }),
        ),
      ),
      switchMap(() => this.loadDetail(sale.id)),
      tap(() => this.spareparts.load()),
    );
  }

  private addToList(sale: Sale): Sale {
    this.items = [sale, ...this.items.filter((s) => s.id !== sale.id)];
    return sale;
  }

  private toSale(api: SaleApi, payment?: PaymentApi): Sale {
    const items: SaleItem[] = (api.items ?? []).map((item) => ({
      sparepartId: item.sparepart_id,
      code: this.spareparts.getById(item.sparepart_id)?.code ?? '-',
      name: item.name,
      unitPrice: item.unit_price,
      quantity: item.qty,
      subtotal: item.subtotal,
    }));

    return {
      id: api.id,
      invoiceNumber: api.invoice_no,
      date: api.created_at,
      items,
      total: api.total,
      paymentMethod: payment ? (METHOD_LABELS[payment.method] ?? payment.method) : '-',
      amountPaid: payment ? (payment.cash_received ?? payment.amount) : api.paid_amount,
      change: payment?.change_amount ?? 0,
      status: api.status === 'cancelled' ? 'cancelled' : 'completed',
      paymentStatus: toPaymentStatus(api.payment_status),
      paymentId: payment?.id ?? null,
    };
  }

  // Ambil semua halaman supaya paging riwayat di halaman Penjualan tetap berjalan di client.
  private fetchAllPages<T>(url: string, extra: Record<string, string> = {}): Observable<T[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<T>>(url, {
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