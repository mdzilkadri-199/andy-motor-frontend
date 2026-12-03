import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Sparepart } from '../../spareparts/sparepart.model';
import { StockReceiveFormValue } from '../stock-movement.model';

@Component({
  selector: 'app-stock-receive-form',
  imports: [FormsModule],
  templateUrl: './stock-receive-form.html',
  styleUrl: './stock-receive-form.css',
})
export class StockReceiveForm {
  @Input({ required: true }) sparepart!: Sparepart;

  // Pesan error dari proses penyimpanan, ditampilkan di form.
  @Input() errorMessage = '';

  @Output() saved = new EventEmitter<StockReceiveFormValue>();
  @Output() cancelled = new EventEmitter<void>();

  quantity: number | null = null;
  note = '';
  submitted = false;

  get quantityError(): string {
    if (this.quantity === null || (this.quantity as unknown) === '') {
      return 'Jumlah wajib diisi.';
    }
    if (!Number.isInteger(this.quantity)) {
      return 'Jumlah harus berupa angka bulat.';
    }
    if (this.quantity < 1) {
      return 'Jumlah minimal 1.';
    }
    return '';
  }

  get stockAfter(): number | null {
    return this.quantityError ? null : this.sparepart.stock + (this.quantity as number);
  }

  submit(): void {
    this.submitted = true;
    if (this.quantityError || this.quantity === null) {
      return;
    }
    this.saved.emit({
      sparepartId: this.sparepart.id,
      quantity: this.quantity,
      note: this.note.trim(),
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}