import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Sparepart } from '../../spareparts/sparepart.model';
import { StockAdjustFormValue } from '../stock-movement.model';

@Component({
  selector: 'app-stock-adjust-form',
  imports: [FormsModule],
  templateUrl: './stock-adjust-form.html',
  styleUrl: './stock-adjust-form.css',
})
export class StockAdjustForm implements OnInit {
  @Input({ required: true }) sparepart!: Sparepart;

  // Pesan error dari proses penyimpanan, ditampilkan di form.
  @Input() errorMessage = '';

  @Output() saved = new EventEmitter<StockAdjustFormValue>();
  @Output() cancelled = new EventEmitter<void>();

  actualStock: number | null = null;
  reason = '';
  submitted = false;

  ngOnInit(): void {
    this.actualStock = this.sparepart.stock;
  }

  get stockError(): string {
    if (this.actualStock === null || (this.actualStock as unknown) === '') {
      return 'Stok sebenarnya wajib diisi.';
    }
    if (!Number.isInteger(this.actualStock)) {
      return 'Stok harus berupa angka bulat.';
    }
    if (this.actualStock < 0) {
      return 'Stok tidak boleh negatif.';
    }
    if (this.actualStock === this.sparepart.stock) {
      return 'Jumlah sama dengan stok saat ini.';
    }
    return '';
  }

  get reasonError(): string {
    const length = this.reason.trim().length;
    if (length === 0) {
      return 'Alasan penyesuaian wajib diisi.';
    }
    if (length < 3) {
      return 'Alasan minimal 3 karakter.';
    }
    return '';
  }

  // Selisih ditampilkan hanya kalau jumlahnya valid.
  get difference(): number | null {
    if (this.actualStock === null || !Number.isInteger(this.actualStock) || this.actualStock < 0) {
      return null;
    }
    return this.actualStock - this.sparepart.stock;
  }

  differenceLabel(): string {
    const diff = this.difference;
    if (diff === null || diff === 0) {
      return '';
    }
    return diff > 0 ? `+${diff}` : String(diff);
  }

  submit(): void {
    this.submitted = true;
    if (this.stockError || this.reasonError || this.actualStock === null) {
      return;
    }
    this.saved.emit({
      sparepartId: this.sparepart.id,
      actualStock: this.actualStock,
      reason: this.reason.trim(),
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}