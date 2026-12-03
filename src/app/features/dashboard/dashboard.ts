import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PageHeader } from '../../shared/page-header/page-header';
import { BadgeTone, StatusBadge } from '../../shared/status-badge/status-badge';
import { API_BASE_URL } from '../../core/config/api';
import { ApiResponse, apiErrorMessage } from '../../core/utils/api';
import { PaymentStore } from '../../core/services/payment-store';
import { SaleStore } from '../../core/services/sale-store';
import { ServiceOrderStore } from '../../core/services/service-order-store';
import { SparepartStore } from '../../core/services/sparepart-store';
import {
  DashboardSummary,
  LowStockItem,
  RecentTransaction,
  ServiceSummary,
} from './dashboard.model';

interface DashboardApi {
  today: { revenue: number; sales_count: number; service_order_count: number };
  low_stock_count: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, PageHeader, StatusBadge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private http = inject(HttpClient);
  private sales = inject(SaleStore);
  private orders = inject(ServiceOrderStore);
  private payments = inject(PaymentStore);
  private spareparts = inject(SparepartStore);

  today = new Date();

  loading = true;
  loadError: string | null = null;

  private snapshot = { pendapatanHariIni: 0, transaksiHariIni: 0, servisHariIni: 0 };

  constructor() {
    this.loadSummary();
  }

  loadSummary(): void {
    this.loading = true;
    this.loadError = null;
    this.http.get<ApiResponse<DashboardApi>>(`${API_BASE_URL}/dashboard/summary`).subscribe({
      next: (res) => {
        const t = res.data.today;
        this.snapshot = {
          pendapatanHariIni: t.revenue,
          transaksiHariIni: t.sales_count,
          servisHariIni: t.service_order_count,
        };
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat ringkasan dashboard.');
        this.loading = false;
      },
    });
  }

  // Angka stok menipis dihitung dari daftar yang sama dengan tabel, supaya selalu cocok.
  get summary(): DashboardSummary {
    return { ...this.snapshot, stokMenipis: this.lowStockTotal };
  }

  // Antrean terlama dulu (store menyimpan terbaru di atas).
  get ongoingServices(): ServiceSummary[] {
    return this.orders.all
      .filter((o) => o.status === 'Menunggu' || o.status === 'Dikerjakan')
      .slice()
      .reverse()
      .slice(0, 5)
      .map((o) => ({
        noServis: o.orderNumber,
        pelanggan: o.customerName,
        kendaraan: `${o.plateNumber} - ${o.vehicleLabel}`,
        keluhan: o.complaint,
        mekanik: o.mechanic,
        status: o.status as ServiceSummary['status'],
      }));
  }

  // Penjualan selesai dan pembayaran servis, digabung dan diurutkan terbaru.
  get recentTransactions(): RecentTransaction[] {
    const rows: { date: string; tx: Omit<RecentTransaction, 'waktu'> }[] = [
      ...this.sales.all
        .filter((s) => s.status === 'completed')
        .map((s) => ({
          date: s.date,
          tx: {
            noTransaksi: s.invoiceNumber,
            pelanggan: 'Umum',
            jenis: 'Penjualan' as const,
            total: s.total,
            metode: s.paymentMethod,
          },
        })),
      ...this.payments.all.map((p) => ({
        date: p.date,
        tx: {
          noTransaksi: p.orderNumber,
          pelanggan: p.customerName,
          jenis: 'Servis' as const,
          total: p.amount,
          metode: p.method,
        },
      })),
    ];

    return rows
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 5)
      .map((r) => ({ ...r.tx, waktu: this.formatTime(r.date) }));
  }

  private get lowStockAll() {
    return this.spareparts.all.filter((p) => p.stock <= p.minimumStock);
  }

  get lowStockTotal(): number {
    return this.lowStockAll.length;
  }

  get lowStockItems(): LowStockItem[] {
    return this.lowStockAll
      .slice()
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8)
      .map((p) => ({
        sparepart: p.name,
        stok: p.stock,
        minimum: p.minimumStock,
        status: p.stock === 0 ? 'Habis' : 'Menipis',
      }));
  }

  private formatTime(iso: string): string {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  formatCurrency(value: number): string {
    return 'Rp ' + value.toLocaleString('id-ID');
  }

  serviceStatusTone(status: ServiceSummary['status']): BadgeTone {
    switch (status) {
      case 'Selesai':
        return 'success';
      case 'Dikerjakan':
        return 'warning';
      default:
        return 'neutral';
    }
  }

  stockStatusTone(status: LowStockItem['status']): BadgeTone {
    return status === 'Habis' ? 'error' : 'warning';
  }
}