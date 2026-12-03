import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { PaymentStore } from '../../../core/services/payment-store';
import { PAYMENT_METHODS, PaymentMethod } from '../../sales/sale.model';
import { ServiceOrder } from '../../service-orders/service-order.model';
import { PaymentFormValue } from '../payment.model';

@Component({
  selector: 'app-payment-form',
  imports: [FormsModule, RupiahPipe],
  templateUrl: './payment-form.html',
  styleUrl: './payment-form.css',
})
export class PaymentForm {
  private store = inject(PaymentStore);

  @Input({ required: true }) order!: ServiceOrder;

  // Pesan error dari proses penyimpanan, ditampilkan di form.
  @Input() errorMessage = '';

  @Output() saved = new EventEmitter<PaymentFormValue>();
  @Output() cancelled = new EventEmitter<void>();

  readonly methods = PAYMENT_METHODS;

  amount: number | null = null;
  method: PaymentMethod = 'Tunai';
  note = '';
  submitted = false;

  get paid(): number {
    return this.store.paidAmount(this.order.id);
  }

  get remaining(): number {
    return this.store.remaining(this.order);
  }

  get amountError(): string {
    if (this.amount === null || (this.amount as unknown) === '') {
      return 'Nominal wajib diisi.';
    }
    if (!Number.isInteger(this.amount)) {
      return 'Nominal harus berupa angka bulat.';
    }
    if (this.amount < 1) {
      return 'Nominal harus lebih dari 0.';
    }
    if (this.amount > this.remaining) {
      return 'Nominal melebihi sisa tagihan.';
    }
    return '';
  }

  payInFull(): void {
    this.amount = this.remaining;
  }

  submit(): void {
    this.submitted = true;
    if (this.amountError || this.amount === null) {
      return;
    }
    this.saved.emit({
      serviceOrderId: this.order.id,
      amount: this.amount,
      method: this.method,
      note: this.note.trim(),
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}