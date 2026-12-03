import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { ReportService } from '../../../core/services/report-service';
import { ServiceOrder, ServiceOrderStatus } from '../../service-orders/service-order.model';
import {
  DateRange,
  PERIOD_OPTIONS,
  PeriodOption,
  ReportSummary,
  SalesReport,
  ServiceReport,
  SparepartUsageRow,
  emptyServiceReport,
  emptySummary,
} from '../report.model';

type Tab = 'ringkasan' | 'penjualan' | 'servis' | 'sparepart';
type StatusFilter = 'Semua' | ServiceOrderStatus;

@Component({
  selector: 'app-reports',
  imports: [DatePipe, FormsModule, PageHeader, RupiahPipe],
  templateUrl: './reports.html',
  styleUrl: './reports.css',
})
export class Reports {
  private reports = inject(ReportService);

  readonly periods = PERIOD_OPTIONS;
  readonly statusOptions: StatusFilter[] = [
    'Semua',
    'Menunggu',
    'Dikerjakan',
    'Selesai',
    'Dibatalkan',
  ];

  tab: Tab = 'ringkasan';

  period: PeriodOption = 'Hari ini';
  customFrom = '';
  customTo = '';

  rangeError = '';
  rangeLabel = '';

  serviceStatusFilter: StatusFilter = 'Semua';

  // Rentang aktif. Hasil laporan dihitung dari store setiap dibaca, jadi angka
  // ikut terisi begitu data selesai dimuat dari API.
  private range: DateRange | null = null;

  constructor() {
    this.refresh();
  }

  get summary(): ReportSummary {
    return this.range ? this.reports.summary(this.range) : emptySummary();
  }

  get salesReport(): SalesReport {
    return this.range ? this.reports.salesReport(this.range) : { sales: [], total: 0 };
  }

  get serviceReport(): ServiceReport {
    return this.range ? this.reports.serviceReport(this.range) : emptyServiceReport();
  }

  get usageRows(): SparepartUsageRow[] {
    return this.range ? this.reports.usage(this.range) : [];
  }

  setTab(tab: Tab): void {
    this.tab = tab;
  }

  get isCustomPeriod(): boolean {
    return this.period === 'Rentang tanggal';
  }

  refresh(): void {
    const result = this.reports.resolveRange(this.period, this.customFrom, this.customTo);

    if (!result.ok) {
      // Rentang kustom belum lengkap atau tidak valid: kosongkan laporan.
      this.rangeError =
        this.isCustomPeriod && !this.customFrom && !this.customTo ? '' : result.message;
      this.rangeLabel = '';
      this.range = null;
      return;
    }

    this.rangeError = '';
    this.rangeLabel = this.reports.describeRange(result.range);
    this.range = result.range;
  }

  // ---------- Servis ----------
  get filteredServiceOrders(): ServiceOrder[] {
    return this.serviceStatusFilter === 'Semua'
      ? this.serviceReport.orders
      : this.serviceReport.orders.filter((o) => o.status === this.serviceStatusFilter);
  }

  badgeClass(status: ServiceOrderStatus): string {
    switch (status) {
      case 'Menunggu':
        return 'badge badge-warning';
      case 'Dikerjakan':
        return 'badge badge-progress';
      case 'Selesai':
        return 'badge badge-success';
      default:
        return 'badge badge-error';
    }
  }

  // ---------- Penggunaan sparepart ----------
  get usageTotalQty(): number {
    return this.usageRows.reduce((sum, row) => sum + row.totalQty, 0);
  }

  get usageTotalValue(): number {
    return this.usageRows.reduce((sum, row) => sum + row.value, 0);
  }
}