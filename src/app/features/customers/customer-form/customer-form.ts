import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Customer, CustomerFormValue } from '../customer.model';

@Component({
  selector: 'app-customer-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.css',
})
export class CustomerForm implements OnChanges {
  @Input() customer: Customer | null = null;
  @Output() save = new EventEmitter<CustomerFormValue>();
  @Output() cancel = new EventEmitter<void>();

  name = '';
  phone = '';
  address = '';

  nameTouched = false;
  phoneTouched = false;

  get nameError(): string | null {
    if (!this.nameTouched) {
      return null;
    }
    if (!this.name.trim()) {
      return 'Nama wajib diisi.';
    }
    if (this.name.trim().length < 3) {
      return 'Nama minimal 3 karakter.';
    }
    return null;
  }

  // Nomor HP opsional: kosong dianggap valid, tetapi jika diisi harus angka dengan panjang wajar.
  get phoneError(): string | null {
    if (!this.phoneTouched) {
      return null;
    }
    const phone = this.phone.trim();
    if (!phone) {
      return null;
    }
    if (!/^\d+$/.test(phone)) {
      return 'Nomor HP hanya boleh berisi angka.';
    }
    if (phone.length < 9 || phone.length > 14) {
      return 'Nomor HP tidak valid.';
    }
    return null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['customer']) {
      this.name = this.customer?.name ?? '';
      this.phone = this.customer?.phone ?? '';
      this.address = this.customer?.address ?? '';
      this.nameTouched = false;
      this.phoneTouched = false;
    }
  }

  onSubmit(): void {
    this.nameTouched = true;
    this.phoneTouched = true;

    if (this.nameError || this.phoneError) {
      return;
    }

    this.save.emit({
      name: this.name.trim(),
      phone: this.phone.trim(),
      address: this.address.trim(),
    });
  }
}