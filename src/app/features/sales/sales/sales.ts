import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../../shared/page-header/page-header';
import { Modal } from '../../../shared/modal/modal';
import { Toast } from '../../../shared/toast/toast';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { Auth } from '../../../core/services/auth';
import { SparepartStore } from '../../../core/services/sparepart-store';
import { SaleStore } from '../../../core/services/sale-store';
import { apiErrorMessage } from '../../../core/utils/api';
import { Sparepart } from '../../spareparts/sparepart.model';
import { CartLine, PAYMENT_METHODS, PaymentMethod, Sale } from '../sale.model';

interface CartDetail {
  sparepart: Sparepart;
  quantity: number;
  subtotal: number;
}

const MAX_REASON_LENGTH = 255;

@Component({
  selector: 'app-sales',
  imports: [DatePipe, FormsModule, PageHeader, Modal, Toast, RupiahPipe],
  templateUrl: './sales.html',
  styleUrl: './sales.css',
})
export class Sales {
  private spareparts = inject(SparepartStore);
  private saleStore = inject(SaleStore);
  private auth = inject(Auth);

  readonly paymentMethods = PAYMENT_METHODS;
  readonly catalogLimit = 8;
  readonly historyPageSize = 5;
  readonly maxReasonLength = MAX_REASON_LENGTH;

  searchTerm = '';
  cart: CartLine[] = [];
  paymentMethod: PaymentMethod = 'Tunai';
  amountPaid: number | null = null;
  saving = false;

  errorMessage = '';
  toastMessage: string | null = null;
  lastSale: Sale | null = null;

  historyPage = 1;
  selectedSale: Sale | null = null;

  // Pembatalan penjualan (admin)
  confirmingCancel = false;
  cancelReason = '';
  cancelError = '';
  cancelling = false;

  get isAdmin(): boolean {
    return this.auth.getUser()?.role?.toLowerCase() === 'admin';
  }

  // ---------- Katalog sparepart ----------
  get catalogMatches(): Sparepart[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.spareparts.all.filter(
      (item) =>
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term),
    );
  }

  get catalog(): Sparepart[] {
    return this.catalogMatches.slice(0, this.catalogLimit);
  }

  // ---------- Keranjang ----------
  get cartDetails(): CartDetail[] {
    const details: CartDetail[] = [];
    for (const line of this.cart) {
      const sparepart = this.spareparts.getById(line.sparepartId);
      if (sparepart) {
        details.push({
          sparepart,
          quantity: line.quantity,
          subtotal: sparepart.sellingPrice * line.quantity,
        });
      }
    }
    return details;
  }

  get total(): number {
    return this.cartDetails.reduce((sum, d) => sum + d.subtotal, 0);
  }

  get itemCount(): number {
    return this.cartDetails.reduce((sum, d) => sum + d.quantity, 0);
  }

  quantityInCart(item: Sparepart): number {
    return this.cart.find((line) => line.sparepartId === item.id)?.quantity ?? 0;
  }

  addToCart(item: Sparepart): void {
    this.errorMessage = '';
    if (item.stock === 0) {
      return;
    }
    const existing = this.cart.find((line) => line.sparepartId === item.id);
    if (!existing) {
      this.cart = [...this.cart, { sparepartId: item.id, quantity: 1 }];
      return;
    }
    if (existing.quantity >= item.stock) {
      this.errorMessage = `Jumlah ${item.name} sudah mencapai stok (${item.stock}).`;
      return;
    }
    this.cart = this.cart.map((line) =>
      line.sparepartId === item.id ? { ...line, quantity: line.quantity + 1 } : line,
    );
  }

  onQuantityChange(detail: CartDetail, input: HTMLInputElement): void {
    this.errorMessage = '';
    let quantity = Math.floor(Number(input.value));
    if (!Number.isFinite(quantity) || quantity < 1) {
      quantity = 1;
    }
    if (quantity > detail.sparepart.stock) {
      quantity = detail.sparepart.stock;
      this.errorMessage = `Stok ${detail.sparepart.name} hanya ${detail.sparepart.stock}.`;
    }
    input.value = String(quantity);
    this.cart = this.cart.map((line) =>
      line.sparepartId === detail.sparepart.id ? { ...line, quantity } : line,
    );
  }

  removeLine(detail: CartDetail): void {
    this.errorMessage = '';
    this.cart = this.cart.filter((line) => line.sparepartId !== detail.sparepart.id);
  }

  clearCart(): void {
    this.cart = [];
    this.amountPaid = null;
    this.errorMessage = '';
  }

  // ---------- Pembayaran ----------
  get change(): number {
    if (this.paymentMethod !== 'Tunai' || this.amountPaid === null) {
      return 0;
    }
    return Math.max(0, this.amountPaid - this.total);
  }

  get shortage(): number {
    if (this.paymentMethod !== 'Tunai' || this.amountPaid === null) {
      return 0;
    }
    return Math.max(0, this.total - this.amountPaid);
  }

  get canCheckout(): boolean {
    if (this.saving || this.cartDetails.length === 0) {
      return false;
    }
    if (this.paymentMethod === 'Transfer') {
      return true;
    }
    return this.amountPaid !== null && this.amountPaid >= this.total;
  }

  onPaymentMethodChange(): void {
    this.errorMessage = '';
    if (this.paymentMethod === 'Transfer') {
      this.amountPaid = null;
    }
  }

  checkout(): void {
    if (!this.canCheckout) {
      return;
    }
    this.saving = true;
    this.errorMessage = '';

    const paid = this.paymentMethod === 'Tunai' ? (this.amountPaid ?? 0) : this.total;

    this.saleStore.checkout(this.cart, this.paymentMethod, paid).subscribe({
      next: ({ sale, paymentError }) => {
        this.saving = false;
        this.lastSale = sale;
        this.cart = [];
        this.amountPaid = null;
        this.historyPage = 1;

        if (paymentError) {
          this.errorMessage =
            `Penjualan ${sale.invoiceNumber} tercatat, tetapi pembayarannya gagal: ` +
            `${paymentError} Catat pembayarannya lewat halaman Pembayaran.`;
        } else {
          this.toastMessage = `Transaksi ${sale.invoiceNumber} berhasil disimpan.`;
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = apiErrorMessage(err, 'Gagal menyimpan transaksi.');
        this.spareparts.load();
      },
    });
  }

  // ---------- Riwayat transaksi ----------
  get history(): Sale[] {
    return this.saleStore.all;
  }

  get loading(): boolean {
    return this.saleStore.loading;
  }

  get loadError(): string | null {
    return this.saleStore.loadError;
  }

  reload(): void {
    this.saleStore.load();
  }

  get historyTotalPages(): number {
    return Math.max(1, Math.ceil(this.history.length / this.historyPageSize));
  }

  get pagedHistory(): Sale[] {
    const start = (this.historyPage - 1) * this.historyPageSize;
    return this.history.slice(start, start + this.historyPageSize);
  }

  goToHistoryPage(page: number): void {
    if (page < 1 || page > this.historyTotalPages) {
      return;
    }
    this.historyPage = page;
  }

  openDetail(sale: Sale): void {
    this.selectedSale = sale;
    this.resetCancel();

    this.saleStore.loadDetail(sale.id).subscribe({
      next: (detail) => {
        if (this.selectedSale?.id === detail.id) {
          this.selectedSale = detail;
        }
      },
      error: (err) => {
        this.toastMessage = `Gagal memuat detail: ${apiErrorMessage(err)}`;
      },
    });
  }

  closeDetail(): void {
    this.selectedSale = null;
    this.resetCancel();
  }

  // ---------- Cetak Nota ----------
  printReceipt(sale: Sale): void {
    // Jika item belum dimuat lengkap (misalnya klik Cetak langsung dari tabel riwayat),
    // muat detailnya dari server terlebih dahulu sebelum mencetak.
    const hasCompleteItems =
      sale.items.length > 0 && sale.items.every((item) => Boolean(item.name));

    if (!hasCompleteItems) {
      this.saleStore.loadDetail(sale.id).subscribe({
        next: (detail) => this.renderAndPrint(detail),
        error: (err) => {
          this.toastMessage = `Gagal memuat data nota: ${apiErrorMessage(err)}`;
        },
      });
      return;
    }

    this.renderAndPrint(sale);
  }

  private renderAndPrint(sale: Sale): void {
    const formatRp = (val: number) =>
      new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
      }).format(val ?? 0);

    const formattedDate = new Date(sale.date).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const cashierName = this.auth.getUser()?.name ?? '-';

    const itemsRows = sale.items
      .map(
        (item) => `
        <tr>
          <td colspan="2" style="padding-top:4px;font-weight:600;">${this.escapeHtml(item.name)}</td>
        </tr>
        <tr>
          <td style="padding-bottom:4px;border-bottom:1px dashed #ccc;">
            ${item.quantity} x ${formatRp(item.unitPrice)}
          </td>
          <td style="text-align:right;padding-bottom:4px;border-bottom:1px dashed #ccc;">
            ${formatRp(item.subtotal)}
          </td>
        </tr>
      `,
      )
      .join('');

    const statusBanner =
      sale.status === 'cancelled'
        ? `<div style="text-align:center;font-weight:bold;border:1px solid #000;padding:3px;margin:6px 0;">*** DIBATALKAN ***</div>`
        : '';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Nota ${this.escapeHtml(sale.invoiceNumber)}</title>
        <style>
          @page { margin: 4mm; }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            color: #000;
            width: 72mm;
            margin: 0 auto;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; }
          td { vertical-align: top; }
        </style>
      </head>
      <body>
        <div class="center">
          <div class="bold" style="font-size:15px;">BENGKEL ANDY MOTOR</div>
          <div style="font-size:11px;">Penjualan Sparepart & Servis Motor</div>
        </div>

        <div class="divider"></div>
        ${statusBanner}

        <table>
          <tr><td>No. Nota</td><td class="right bold">${this.escapeHtml(sale.invoiceNumber)}</td></tr>
          <tr><td>Waktu</td><td class="right">${formattedDate}</td></tr>
          <tr><td>Kasir</td><td class="right">${this.escapeHtml(cashierName)}</td></tr>
          <tr><td>Metode</td><td class="right">${this.escapeHtml(sale.paymentMethod)}</td></tr>
        </table>

        <div class="divider"></div>

        <table>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <div class="divider"></div>

        <table>
          <tr class="bold" style="font-size:13px;">
            <td>TOTAL</td>
            <td class="right">${formatRp(sale.total)}</td>
          </tr>
          <tr>
            <td>Dibayar</td>
            <td class="right">${formatRp(sale.amountPaid)}</td>
          </tr>
          <tr>
            <td>Kembalian</td>
            <td class="right">${formatRp(sale.change)}</td>
          </tr>
        </table>

        <div class="divider"></div>
        <div class="center" style="font-size:11px;margin-top:8px;">
          Terima kasih atas kunjungan Anda.<br/>
          Barang yang sudah dibeli tidak dapat ditukar/dikembalikan.
        </div>
      </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();

      iframe.contentWindow?.focus();
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => document.body.removeChild(iframe), 1000);
      }, 150);
    }
  }

  private escapeHtml(text: string): string {
    return (text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------- Pembatalan penjualan (admin) ----------
  private resetCancel(): void {
    this.confirmingCancel = false;
    this.cancelReason = '';
    this.cancelError = '';
  }

  openCancel(): void {
    this.cancelReason = '';
    this.cancelError = '';
    this.confirmingCancel = true;
  }

  closeCancel(): void {
    this.resetCancel();
  }

  get reasonError(): string {
    const sale = this.selectedSale;
    if (!sale || sale.paymentId === null) {
      return '';
    }
    const reason = this.cancelReason.trim();
    if (!reason) {
      return 'Alasan wajib diisi.';
    }
    if (reason.length > MAX_REASON_LENGTH) {
      return `Alasan maksimal ${MAX_REASON_LENGTH} karakter.`;
    }
    return '';
  }

  confirmCancel(): void {
    const sale = this.selectedSale;
    if (!sale || this.cancelling || this.reasonError) {
      return;
    }
    this.cancelling = true;
    this.cancelError = '';

    this.saleStore.cancel(sale, this.cancelReason.trim()).subscribe({
      next: (detail) => {
        this.cancelling = false;
        this.selectedSale = detail;
        this.resetCancel();
        this.toastMessage = `Transaksi ${detail.invoiceNumber} dibatalkan. Stok dikembalikan.`;
      },
      error: (err) => {
        this.cancelling = false;
        this.cancelError = apiErrorMessage(err, 'Gagal membatalkan penjualan.');
        const latest = this.saleStore.all.find((s) => s.id === sale.id);
        if (latest) {
          this.selectedSale = latest;
        }
      },
    });
  }
}